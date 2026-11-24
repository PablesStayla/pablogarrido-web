import { createHmac } from "node:crypto";
import { eq, lt, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { rateLimits } from "@/db/schema";

/**
 * Rate limiting con ventanas fijas. Dos backends:
 *
 * 1. **Upstash Redis (REST)** — cuando `UPSTASH_REDIS_REST_URL` y
 *    `UPSTASH_REDIS_REST_TOKEN` están definidas. Estado externo al proceso
 *    (enterprise: el límite sobrevive caídas de la BD y escala horizontal
 *    sin acoplarse a pg). Ventanas fijas por bucket `rl:{clave}:{ventana}`
 *    con INCR + EXPIRE NX (atómico en Redis, autolimpiezo por TTL).
 * 2. **PostgreSQL** — respaldo por defecto (tabla `rate_limits`, upsert con
 *    RETURNING). Compartido entre instancias serverless igual que antes.
 *
 * Si Upstash falla en caliente, se cae a Postgres con un warning: una
 * caída del limitador nunca derriba al sitio (los llamantes, además,
 * tienen su propio try/catch fail-open). Las claves son HMAC-SHA256:
 * nunca se guardan IPs ni correos en claro.
 */

const DEFAULT_CONTACT_RATE_LIMIT = 5;

/**
 * Límite por hora de envíos de contacto por IP desde `CONTACT_RATE_LIMIT_PER_HOUR`.
 * Si falta, no es un entero válido o es menor que 1, vuelve al valor por defecto (5).
 */
function parsePositiveInt(trimmed: string): number {
  const parsed = Number(trimmed);
  return Number.isSafeInteger(parsed) && parsed >= 1 ? parsed : DEFAULT_CONTACT_RATE_LIMIT;
}

export function contactRateLimitPerHour(
  raw: string | undefined = process.env.CONTACT_RATE_LIMIT_PER_HOUR,
): number {
  if (!raw) return DEFAULT_CONTACT_RATE_LIMIT;
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) return DEFAULT_CONTACT_RATE_LIMIT;
  return parsePositiveInt(trimmed);
}

export function rateLimitKey(scope: string, value: string): string {
  const secret = process.env.RATE_LIMIT_SECRET ?? process.env.AUTH_SECRET;
  if (!secret && process.env.NODE_ENV === "production") {
    throw new Error("RATE_LIMIT_SECRET es obligatoria para rate-limit en producción");
  }
  const key = secret ?? "solo-para-pruebas-locales";
  return createHmac("sha256", key).update(`${scope}:${value}`).digest("hex");
}

function cleanIpToken(value: string | null | undefined): string {
  const trimmed = value ? value.trim() : "";
  return trimmed || "desconocida";
}

/** IP del cliente a partir de las cabeceras del proxy (Vercel). */
export function clientIp(header: { get(name: string): string | null }): string {
  const forwarded = header.get("x-forwarded-for");
  if (forwarded) return cleanIpToken(forwarded.split(",")[0]);
  return cleanIpToken(header.get("x-real-ip"));
}

function upstashConfig(): { url: string; token: string } | null {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;
  return { url: url.replace(/\/+$/, ""), token };
}

type UpstashResult = { result?: unknown; error?: string };

/** POST /pipeline de Upstash (una sola ida y vuelta para varios comandos). */
async function upstashPipeline(commands: Array<Array<string | number>>): Promise<UpstashResult[]> {
  const cfg = upstashConfig();
  if (!cfg) throw new Error("upstash no configurado");
  const res = await fetch(`${cfg.url}/pipeline`, {
    method: "POST",
    headers: {
      authorization: `Bearer ${cfg.token}`,
      "content-type": "application/json",
    },
    body: JSON.stringify(commands),
    cache: "no-store",
    signal: AbortSignal.timeout(3_000),
  });
  if (!res.ok) throw new Error(`upstash HTTP ${res.status}`);
  const out = (await res.json()) as UpstashResult[];
  if (!Array.isArray(out)) throw new Error("upstash: respuesta inesperada");
  return out;
}

function assertUpstashResult(entry: UpstashResult | undefined, command: string): unknown {
  if (entry?.error) throw new Error(`upstash ${command}: ${entry.error}`);
  return entry?.result;
}

/** Ventana fija por bucket temporal: INCR + EXPIRE NX (solo el primero fija TTL). */
async function consumeUpstash(key: string, limit: number, windowMs: number): Promise<boolean> {
  const windowSec = Math.max(1, Math.ceil(windowMs / 1000));
  const bucket = `rl:${key}:${Math.floor(Date.now() / windowMs)}`;
  const [incr, expire] = await upstashPipeline([
    ["INCR", bucket],
    ["EXPIRE", bucket, windowSec, "NX"],
  ]);
  const rawCount = assertUpstashResult(incr, "INCR");
  assertUpstashResult(expire, "EXPIRE");
  return Number(rawCount ?? 1) <= limit;
}

/**
 * Consume un intento vía Upstash con caída a Postgres si Upstash falla.
 */
export async function consumeRateLimit(
  key: string,
  limit: number,
  windowMs: number,
): Promise<boolean> {
  if (upstashConfig()) {
    try {
      return await consumeUpstash(key, limit, windowMs);
    } catch (error) {
      console.warn(
        JSON.stringify({
          level: "warn",
          msg: "rate-limit: Upstash falló; se usa Postgres",
          err: error instanceof Error ? error.message : String(error),
        }),
      );
    }
  }
  return consumePostgres(key, limit, windowMs);
}

/** Backend Postgres (tabla `rate_limits`, upsert con RETURNING). */
async function consumePostgres(key: string, limit: number, windowMs: number): Promise<boolean> {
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

async function scanAndDeleteUpstashBatch(key: string, cursor: string): Promise<string> {
  const [scan] = await upstashPipeline([["SCAN", cursor, "MATCH", `rl:${key}:*`, "COUNT", 100]]);
  const result = assertUpstashResult(scan, "SCAN");
  const [next, keys] = (result as [string, string[]]) ?? ["0", []];
  if (keys.length > 0) {
    await upstashPipeline(keys.map((bucket) => ["DEL", bucket]));
  }
  return String(next);
}

/** Limpieza best-effort de buckets Upstash de un ámbito (SCAN + DEL, máx. 3 pasadas). */
async function resetUpstashBuckets(key: string): Promise<void> {
  try {
    let cursor = "0";
    for (let round = 0; round < 3; round += 1) {
      cursor = await scanAndDeleteUpstashBatch(key, cursor);
      if (cursor === "0") return;
    }
  } catch (error) {
    console.warn(
      JSON.stringify({
        level: "warn",
        msg: "rate-limit: no se pudieron limpiar los buckets Upstash (best-effort)",
        err: error instanceof Error ? error.message : String(error),
      }),
    );
  }
}

/** Limpia el contador (p. ej. tras un login exitoso). Postgres + Upstash (best-effort). */
export async function resetRateLimit(key: string): Promise<void> {
  const db = await getDb();
  await db.delete(rateLimits).where(eq(rateLimits.key, key));

  if (upstashConfig()) await resetUpstashBuckets(key);
}
