/**
 * @file apply-base-schema.mjs
 * @description Aplica ÚNICAMENTE el esquema base `drizzle/0000_supabase_postgres.sql`
 * a la BD local desechable `pegm_e2e` (workflow nocturno k6 “Carga del asistente”
 * y uso local). Es el mismo paso que hace el e2e antes de levantar las apps.
 *
 * Por qué solo 0000: 0001 crea roles/policies y hace REVOKE sobre
 * anon/authenticated; 0002 concede a roles Supabase; 0003 asume 0002 aplicada.
 * Ninguna de las tres corre sobre PostgreSQL vanilla (los roles no existen),
 * por eso no forman parte del arranque efímero del runner.
 *
 * La aplicación entera 0000 es transaccional: o entra completa o no entra.
 * Uso: node scripts/apply-base-schema.mjs [--reset]
 *   --reset  DROP SCHEMA public CASCADE + CREATE SCHEMA public antes de aplicar
 *            (destructivo; permitido solo porque la guardia limita a pegm_e2e local).
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { Pool } from "pg";

const root = path.resolve(import.meta.dirname, "..");
const reset = process.argv.includes("--reset");
const url = process.env.DATABASE_URL ?? "postgresql://postgres:postgres@127.0.0.1:5432/pegm_e2e";
const parsed = new URL(url);
if (!["localhost", "127.0.0.1"].includes(parsed.hostname) || parsed.pathname !== "/pegm_e2e") {
  throw new Error(
    "apply-base-schema solo opera sobre la BD local pegm_e2e. DATABASE_URL inválida.",
  );
}

const pool = new Pool({ connectionString: url, max: 1 });
try {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    if (reset) {
      await client.query("DROP SCHEMA IF EXISTS public CASCADE");
      await client.query("CREATE SCHEMA public");
    }
    const sql = readFileSync(path.join(root, "drizzle/0000_supabase_postgres.sql"), "utf8");
    for (const statement of sql
      .split("--> statement-breakpoint")
      .map((s) => s.trim())
      .filter(Boolean)) {
      await client.query(statement);
    }
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
} finally {
  await pool.end();
}

console.log(`[apply-base-schema] 0000 aplicado en pegm_e2e${reset ? " (con reset)" : ""}`);
