// Las migraciones 0001–0003 requieren roles de Supabase y se excluyen del esquema aislado.
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import type { Db } from "@/db";
import * as schema from "@/db/schema";

function testConnectionUrl(): string {
  const url = process.env.TEST_DATABASE_URL;
  if (!url) throw new Error("TEST_DATABASE_URL obligatorio para tests de integración PostgreSQL");
  const parsed = new URL(url);
  // Never run schema-creating integration tests against Supabase production!
  if (!["localhost", "127.0.0.1", "::1"].includes(parsed.hostname)) {
    throw new Error("Los tests PostgreSQL solo aceptan servidores locales");
  }
  return url;
}

/** Migraciones de Supabase (roles y RAG) que no van al esquema aislado. */
export const MIGRACIONES_EXCLUIDAS = [
  "0001_runtime_roles",
  "0002_assistant_rag_chunks",
  "0003_assistant_chunks_kind_locator_title_idx",
] as const;

/**
 * Migraciones que arman el esquema aislado, en orden. Toda migración nueva de
 * drizzle/meta/_journal.json debe estar aquí o en MIGRACIONES_EXCLUIDAS: lo
 * verifica test-db.test.ts (sin eso, las pruebas de BD fallan solo en la CI).
 */
export const MIGRACIONES_APLICADAS = [
  "0000_supabase_postgres",
  "0004_lessons_course_fk",
  "0005_ai_suggestions",
  "0006_project_outcome",
  "0007_papelera_y_programacion",
  "0008_carrito_compras",
  "0009_project_product_mvp_fields",
] as const;

const PUBLIC_REF = '"public"."courses"';

function leerMigracion(tag: string): string {
  const source = readFileSync(path.join(process.cwd(), "drizzle", `${tag}.sql`), "utf8");
  if (!tag.startsWith("0004_")) return source;
  // 0004 (drizzle-kit) califica el FK como "public"."courses" — correcto en
  // Supabase (producción), pero aquí las tablas viven en el esquema aislado
  // test_<uuid> vía search_path; reescribimos a referencia sin calificar.
  if (!source.includes(PUBLIC_REF)) {
    throw new Error(`0004 no contiene ${PUBLIC_REF}; ajustar el fixture test-db.ts`);
  }
  return source.replaceAll(PUBLIC_REF, '"courses"');
}

/**
 * Sentencias de una migración, sin las que nombran roles exclusivos de Supabase
 * (`pegm_web`, `pegm_admin`, `anon`, `authenticated`): no existen en un
 * PostgreSQL local o de CI y el esquema aislado no los necesita.
 */
export function sentenciasDe(source: string): string[] {
  return source
    .split("--> statement-breakpoint")
    .map((s) => s.trim())
    .filter((s) => s !== "" && !/\b(pegm_(web|admin)|anon|authenticated)\b/.test(s));
}

/** Aplica todas las migraciones en una transacción; ante un error, la revierte. */
async function aplicarMigraciones(pool: Pool): Promise<void> {
  const sources = MIGRACIONES_APLICADAS.map(leerMigracion);
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    for (const source of sources) {
      for (const statement of sentenciasDe(source)) await client.query(statement);
    }
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

async function eliminarEsquema(url: string, schemaName: string): Promise<void> {
  const cleaner = new Pool({ connectionString: url, max: 1 });
  try {
    await cleaner.query(`DROP SCHEMA "${schemaName}" CASCADE`);
  } finally {
    await cleaner.end();
  }
}

export async function makeTestDb(): Promise<{ db: Db; cleanup: () => Promise<void> }> {
  const url = testConnectionUrl();
  const schemaName = `test_${randomUUID().replaceAll("-", "")}`;
  const adminPool = new Pool({ connectionString: url, max: 1 });
  await adminPool.query(`CREATE SCHEMA "${schemaName}"`);
  await adminPool.end();

  const pool = new Pool({ connectionString: url, max: 1, options: `-c search_path=${schemaName}` });
  try {
    await aplicarMigraciones(pool);
    const db = drizzle(pool, { schema });
    return {
      db,
      cleanup: async () => {
        await pool.end();
        await eliminarEsquema(url, schemaName);
      },
    };
  } catch (error) {
    await pool.end();
    await eliminarEsquema(url, schemaName);
    throw error;
  }
}
