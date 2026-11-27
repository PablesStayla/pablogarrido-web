/**
 * Reingesta del corpus del asistente IA (RAG).
 *
 * Uso:
 *   DATABASE_URL=postgresql://... pnpm ingest:assistant            # desde la BD (defecto)
 *   DATABASE_URL=... pnpm ingest:assistant -- --static             # semillas estáticas
 *   DATABASE_URL=... DATABASE_SSL_CA="$(cat ca.pem)" pnpm ingest:assistant
 *
 * - Requiere la migración 0002 aplicada (tabla assistant_chunks).
 * - Requiere LLM_API_KEY (Gemini/compatible) para los embeddings.
 * - Idempotente y transaccional: borra y reinserta todos los chunks.
 * - `--from-db` (defecto): corpus desde lo publicado en /admin (settings,
 *   experiencia, educación, proyectos, skills, idiomas, certificaciones,
 *   cursos y plantillas `published`). Fallback a semillas por sección si la
 *   tabla está vacía. El contenido del panel nunca se pierde por reingestar.
 * - La web funciona sin correr esto: cae al brief sin contexto (y a recuperación local).
 *
 * Diagnóstico típico:
 * - "relation \"assistant_chunks\" does not exist" → aplica las migraciones primero
 *   (`DATABASE_MIGRATION_URL=... pnpm exec drizzle-kit migrate`).
 * - "embeddings HTTP 4xx" → LLM_API_KEY/LLM_BASE_URL mal apuntados.
 */

import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "../src/db/schema";
import { reindexAssistant } from "../src/lib/assistant/reindex";

const log = (message: string) => console.log(message);

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    console.error(`[ingest] falta ${name}. Define la variable y reintenta.`);
    process.exit(2);
  }
  return value;
}

/** Pool de una sola conexión: sin TLS en local, con verificación de CA en remoto. */
function createPool(databaseUrl: string): Pool {
  const local = ["localhost", "127.0.0.1", "[::1]"].some((host) => databaseUrl.includes(host));
  return new Pool({
    connectionString: databaseUrl,
    ssl: local ? false : { rejectUnauthorized: true, ca: process.env.DATABASE_SSL_CA || undefined },
    max: 1,
    connectionTimeoutMillis: 10_000,
    idleTimeoutMillis: 5_000,
  });
}

/** Aviso temprano si la tabla no existe (código 42P01): cierra el pool y sale con 1. */
async function assertAssistantChunks(pool: Pool): Promise<void> {
  try {
    await pool.query("select 1 from assistant_chunks limit 0");
  } catch (error) {
    console.error(`[ingest] no se puede leer assistant_chunks: ${String(error)}`);
    console.error(
      "[ingest] aplica primero la migración 0002:\n  DATABASE_MIGRATION_URL=postgresql://… pnpm exec drizzle-kit migrate",
    );
    await pool.end();
    process.exit(1);
  }
}

async function runReindex(pool: Pool, source: "static" | "db"): Promise<void> {
  try {
    const db = drizzle(pool, { schema });
    const result = await reindexAssistant(db, { source, log });
    console.log(
      `[ingest] listo: ${result.chunks} chunks vigentes en assistant_chunks (fuente: ${result.source})`,
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`[ingest] falló: ${message}`);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

async function main() {
  const databaseUrl = requireEnv("DATABASE_URL");
  requireEnv("LLM_API_KEY");
  const source = process.argv.includes("--static") ? "static" : "db";

  const pool = createPool(databaseUrl);
  await assertAssistantChunks(pool);
  await runReindex(pool, source);
}

void main();
