import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";
import { ensureAdminUser, seedIfEmpty } from "./seed";

export type Db = NodePgDatabase<typeof schema>;

/**
 * Supabase/PostgreSQL with the Node pg driver, exclusively server-side.
 * Session/transaction pooler connection string is stored in DATABASE_URL.
 * Use one connection per serverless instance to avoid exhausting the pool.
 * Unlike SQLite, production migrations must run in a controlled step before deploy.
 */
let client: Pool | undefined;
let dbPromise: Promise<Db> | undefined;

function getConnectionUrl(): string {
  const url = process.env.DATABASE_URL;
  if (!url || !/^postgres(ql)?:\/\//.test(url)) {
    throw new Error(
      "DATABASE_URL (PostgreSQL/Supabase) es obligatoria. Configura el entorno antes de iniciar la aplicación.",
    );
  }
  const parsed = new URL(url);
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(parsed.hostname);
  const mode = parsed.searchParams.get("sslmode");
  if (!local && mode && mode !== "verify-full") {
    throw new Error("La base remota requiere TLS con verificación completa (sslmode=verify-full).");
  }
  // pg interpreta estos parámetros después de las opciones TLS; el CA se configura aquí.
  for (const key of ["ssl", "sslmode", "sslrootcert", "sslcert", "sslkey"])
    parsed.searchParams.delete(key);
  return parsed.toString();
}

async function initialize(): Promise<Db> {
  const connectionString = getConnectionUrl();
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(new URL(connectionString).hostname);
  const pool = new Pool({
    connectionString,
    ssl: local ? false : { rejectUnauthorized: true, ca: process.env.DATABASE_SSL_CA || undefined },
    max: 1,
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 10_000,
    allowExitOnIdle: true,
  });
  try {
    // Fail fast: never seed admin accounts against missing/unmigrated tables.
    await pool.query("select 1 from settings limit 0");
    const db = drizzle(pool, { schema });
    // No migrations on page requests. Deploy migrations separately with
    // drizzle-kit migrate, then run admin seed once against the migrated DB.
    if (process.env.PEGM_APP === "admin") {
      await seedIfEmpty(db);
      await ensureAdminUser(db);
    }
    client = pool;
    return db;
  } catch (error) {
    await pool.end();
    throw error;
  }
}

export function getDb(): Promise<Db> {
  dbPromise ??= initialize().catch((error: unknown) => {
    dbPromise = undefined;
    throw error;
  });
  return dbPromise;
}

/** Called by CLI/tests, never from a live request. */
export async function closeDb(): Promise<void> {
  const pool = client;
  client = undefined;
  dbPromise = undefined;
  await pool?.end();
}
