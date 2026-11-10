/** Postgres integration test fixture: creates a unique isolated schema.
 * Aplica 0000 (esquema base) + 0004 (FK lessons→courses) + 0005
 * (ai_suggestions): todas son DDL vanilla. 0001–0003 asumen roles/policies
 * de Supabase y se excluyen a propósito. */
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

export async function makeTestDb(): Promise<{ db: Db; cleanup: () => Promise<void> }> {
  const url = testConnectionUrl();
  const schemaName = `test_${randomUUID().replaceAll("-", "")}`;
  const adminPool = new Pool({ connectionString: url, max: 1 });
  await adminPool.query(`CREATE SCHEMA "${schemaName}"`);
  await adminPool.end();

  const pool = new Pool({ connectionString: url, max: 1, options: `-c search_path=${schemaName}` });
  try {
    // 0004 (drizzle-kit) califica el FK como "public"."courses" — correcto en
    // Supabase (producción), pero aquí las tablas viven en el esquema aislado
    // test_<uuid> vía search_path; reescribimos a referencia sin calificar.
    const root = path.join(process.cwd(), "drizzle");
    const base = readFileSync(path.join(root, "0000_supabase_postgres.sql"), "utf8");
    const fkSource = readFileSync(path.join(root, "0004_lessons_course_fk.sql"), "utf8");
    const aiSource = readFileSync(path.join(root, "0005_ai_suggestions.sql"), "utf8");
    const PUBLIC_REF = '"public"."courses"';
    if (!fkSource.includes(PUBLIC_REF)) {
      throw new Error(`0004 no contiene ${PUBLIC_REF}; ajustar el fixture test-db.ts`);
    }
    const sources = [base, fkSource.replaceAll(PUBLIC_REF, '"courses"'), aiSource];
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      for (const source of sources) {
        const pieces = source
          .split("--> statement-breakpoint")
          .map((s) => s.trim())
          .filter(Boolean);
        for (const statement of pieces) await client.query(statement);
      }
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
    const db = drizzle(pool, { schema });
    return {
      db,
      cleanup: async () => {
        await pool.end();
        const cleaner = new Pool({ connectionString: url, max: 1 });
        try {
          await cleaner.query(`DROP SCHEMA "${schemaName}" CASCADE`);
        } finally {
          await cleaner.end();
        }
      },
    };
  } catch (error) {
    await pool.end();
    const cleaner = new Pool({ connectionString: url, max: 1 });
    try {
      await cleaner.query(`DROP SCHEMA "${schemaName}" CASCADE`);
    } finally {
      await cleaner.end();
    }
    throw error;
  }
}
