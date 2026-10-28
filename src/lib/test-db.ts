/** Postgres integration test fixture: creates a unique isolated schema. */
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
    const source = readFileSync(
      path.join(process.cwd(), "drizzle/0000_supabase_postgres.sql"),
      "utf8",
    );
    const pieces = source
      .split("--> statement-breakpoint")
      .map((s) => s.trim())
      .filter(Boolean);
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      for (const statement of pieces) await client.query(statement);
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
