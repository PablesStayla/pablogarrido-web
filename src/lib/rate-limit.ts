import { createHmac } from "node:crypto";
import { eq, lt, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { rateLimits } from "@/db/schema";

/**
 * Rate limiting con ventanas fijas en la base de datos (compartido entre
 * instancias serverless). Las claves son HMAC-SHA256: nunca se guardan IPs
 * ni correos en claro.
 */

const DEFAULT_CONTACT_RATE_LIMIT = 5;

/**
 * Límite por hora de envíos de contacto por IP desde `CONTACT_RATE_LIMIT_PER_HOUR`.
 * Si falta, no es un entero válido o es menor que 1, vuelve al valor por defecto (5).
 */
export function contactRateLimitPerHour(
  raw: string | undefined = process.env.CONTACT_RATE_LIMIT_PER_HOUR,
): number {
  const trimmed = raw?.trim() ?? "";
  if (!/^\d+$/.test(trimmed)) return DEFAULT_CONTACT_RATE_LIMIT;
  const parsed = Number(trimmed);
  return Number.isSafeInteger(parsed) && parsed >= 1 ? parsed : DEFAULT_CONTACT_RATE_LIMIT;
}

export function rateLimitKey(scope: string, value: string): string {
  const secret = process.env.RATE_LIMIT_SECRET ?? process.env.AUTH_SECRET;
  if (!secret && process.env.NODE_ENV === "production") {
    throw new Error("RATE_LIMIT_SECRET es obligatoria para rate-limit en producción");
  }
  const key = secret ?? "solo-para-pruebas-locales";
  return createHmac("sha256", key).update(`${scope}:${value}`).digest("hex");
}

/** IP del cliente a partir de las cabeceras del proxy (Vercel). */
export function clientIp(header: { get(name: string): string | null }): string {
  const forwarded = header.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim() || "desconocida";
  return header.get("x-real-ip")?.trim() || "desconocida";
}

/**
 * Consume un intento. Devuelve true si está permitido.
 * Upsert atómico con `RETURNING`: la ventana se resetea sola al cambiar.
 */
export async function consumeRateLimit(
  key: string,
  limit: number,
  windowMs: number,
): Promise<boolean> {
  const db = await getDb();
  const now = Date.now();
  const windowStart = now - (now % windowMs);

  const rows = await db
    .insert(rateLimits)
    .values({ key, windowStart, count: 1 })
    .onConflictDoUpdate({
      target: rateLimits.key,
      set: {
        windowStart: sql`excluded.window_start`,
        count: sql`case when ${rateLimits.windowStart} = excluded.window_start then ${rateLimits.count} + 1 else 1 end`,
      },
    })
    .returning({ count: rateLimits.count });

  const count = rows[0]?.count ?? 1;

  // Purga perezosa: al abrir ventana nueva, limpia las vencidas (índice por window_start).
  if (count === 1) {
    await db.delete(rateLimits).where(lt(rateLimits.windowStart, windowStart - windowMs));
  }

  return count <= limit;
}

/** Limpia el contador (p. ej. tras un login exitoso). */
export async function resetRateLimit(key: string): Promise<void> {
  const db = await getDb();
  await db.delete(rateLimits).where(eq(rateLimits.key, key));
}
