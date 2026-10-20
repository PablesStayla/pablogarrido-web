/**
 * Rate limiting granular compartido entre instancias serverless.
 *
 * Almacena contadores por clave en la tabla `rate_limits` de la base de datos.
 * Cada clave tiene una ventana de tiempo y un límite máximo de peticiones.
 *
 * Dos niveles de API:
 *  1. `rateLimit(options)` - retorna resultado detallado con metadata
 *  2. `consumeRateLimit(key, limit, windowMs)` - retorna boolean (usado por tests)
 *
 * Uso:
 *   const { allowed, remaining } = await rateLimit({
 *     key: `api:${ip}:${endpoint}`,
 *     limit: 100,
 *     windowMs: 60000,
 *   });
 */

import { createHmac } from "node:crypto";
import { eq, isNull, isNotNull, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { rateLimits } from "@/db/schema";

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetAt: number;
  retryAfter?: number;
}

export interface RateLimitOptions {
  /** Clave única para identificar el bucket (ej. IP + endpoint). */
  key: string;
  /** Número máximo de peticiones permitidas en la ventana. */
  limit: number;
  /** Duración de la ventana en milisegundos. */
  windowMs: number;
}

/**
 * Extrae la IP del cliente de los headers de la request.
 * Prioriza x-forwarded-for, luego x-real-ip, luego 'desconocida'.
 */
export function clientIp(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0].trim() || "desconocida";
  }
  const realIp = headers.get("x-real-ip");
  if (realIp) return realIp.trim();
  return "desconocida";
}

/**
 * Genera una clave determinística (SHA-256 hex, 64 caracteres) para rate limiting.
 * Separa por ámbito (scope) e identificador.
 */
export function rateLimitKey(scope: string, identifier: string): string {
  return createHmac("sha256", `${scope}:${identifier}`).digest("hex");
}

/**
 * Verifica y actualiza el contador de rate limiting para una clave dada.
 * Retorna si la petición está permitida y los metadatos de la ventana.
 */
export async function rateLimit({
  key,
  limit,
  windowMs,
}: RateLimitOptions): Promise<RateLimitResult> {
  const db = await getDb();
  const now = Date.now();
  const windowStart = now - (now % windowMs);
  const resetAt = windowStart + windowMs;

  // Buscar registro existente para esta clave
  const existing = await db
    .select()
    .from(rateLimits)
    .where(eq(rateLimits.key, key))
    .limit(1);

  const record = existing[0];

  // Determinar si estamos en la misma ventana o una nueva
  const sameWindow = record?.windowStart === windowStart;
  const currentCount = sameWindow ? (record.count ?? 0) + 1 : 1;
  const allowed = currentCount <= limit;

  // Upsert: insertar o actualizar según exista el registro
  await db
    .insert(rateLimits)
    .values({
      key,
      windowStart,
      count: currentCount,
    })
    .onConflictDoUpdate({
      target: rateLimits.key,
      set: {
        windowStart,
        count: currentCount,
      },
    });

  const remaining = Math.max(0, limit - currentCount);
  const retryAfter = allowed ? undefined : Math.ceil((resetAt - now) / 1000);

  return {
    allowed,
    limit,
    remaining,
    resetAt,
    ...(retryAfter !== undefined ? { retryAfter } : {}),
  };
}

/**
 * Consume un cupo de rate limiting. Retorna true si está permitido,
 * false si se excedió el límite. Interfaz simple para tests y middleware.
 */
export async function consumeRateLimit(
  key: string,
  limit: number,
  windowMs: number,
): Promise<boolean> {
  const result = await rateLimit({ key, limit, windowMs });
  return result.allowed;
}

/**
 * Elimina el contador de rate limiting para una clave (reset).
 */
export async function resetRateLimit(key: string): Promise<void> {
  const db = await getDb();
  await db.delete(rateLimits).where(eq(rateLimits.key, key));
}

/**
 * Configuraciones de rate limiting predefinidas por tipo de operación.
 */
export const RATE_LIMIT_CONFIGS: Record<string, RateLimitOptions> = {
  "api.auth.login": { key: "", limit: 10, windowMs: 60000 },
  "api.auth.export": { key: "", limit: 30, windowMs: 60000 },
  "api.admin.write": { key: "", limit: 60, windowMs: 60000 },
  "api.admin.read": { key: "", limit: 120, windowMs: 60000 },
  "api.public.analytics": { key: "", limit: 100, windowMs: 60000 },
  "api.webhook.receive": { key: "", limit: 1000, windowMs: 60000 },
};

// Exportar isNull y isNotNull para uso en otros módulos que las necesiten
export { isNull, isNotNull };
