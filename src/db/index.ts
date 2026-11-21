import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import {
  about,
  certifications,
  education,
  experience,
  languages,
  projects,
  seedCourses,
  seedLessons,
  seedTemplates,
  site,
  skills,
} from "@/lib/content";
import { hashPassword } from "@/lib/password";
import { resolveInitialAdminCredentials } from "@/lib/seed-credentials";
import * as schema from "./schema";
import { ensureAdminUser, seedIfEmpty } from "./seed";
import type { Db } from "./types";

export type { Db };

/**
 * Supabase/PostgreSQL with the Node pg driver, exclusively server-side.
 * DATABASE_URL must be a Session pooler (port 5432) URL for serverless; the
 * transaction pooler (:6543) breaks pg connections and direct db.<ref>.supabase.co
 * is IPv6-only. Use one connection per serverless instance.
 * Unlike SQLite, production migrations must run in a controlled step before deploy.
 */
let client: Pool | undefined;
let dbPromise: Promise<Db> | undefined;

const SEED_DATE = new Date("2026-01-01T00:00:00.000Z");

type MockAdminUser = {
  id: number;
  email: string;
  name: string;
  passwordHash: string;
  role: string;
  sessionEpoch: number;
  createdAt: Date;
};

function appendMockRows(table: unknown, store: unknown[], inserted: unknown[]): void {
  const needsTimestamp = table === schema.auditLog;
  for (const row of inserted) {
    const record = row as Record<string, unknown>;
    const item = {
      id: store.length + 1,
      ...(needsTimestamp && !record.createdAt ? { createdAt: new Date() } : {}),
      ...record,
    };
    if (needsTimestamp) {
      store.unshift(item);
    } else {
      store.push(item);
    }
  }
}

function createMockDb(devUsers: MockAdminUser[] = []): Db {
  const tables = new Map<unknown, unknown[]>([
    [
      schema.settings,
      [
        {
          id: 1,
          name: site.name,
          title: site.title,
          tagline: site.tagline,
          location: site.location,
          email: site.email,
          linkedin: site.linkedin,
          github: site.github,
          availability: site.availability,
          aboutHeading: about.heading,
          aboutP1: about.paragraphs[0] ?? "",
          aboutP2: about.paragraphs[1] ?? "",
          aboutP3: about.paragraphs[2] ?? "",
          updatedAt: SEED_DATE,
        },
      ],
    ],
    [
      schema.projects,
      projects.map((p, i) => ({
        id: i + 1,
        ...p,
        sortOrder: i,
        createdAt: SEED_DATE,
        updatedAt: SEED_DATE,
      })),
    ],
    [schema.experience, experience.map((e, i) => ({ id: i + 1, ...e, sortOrder: i }))],
    [schema.education, education.map((e, i) => ({ id: i + 1, ...e, sortOrder: i }))],
    [schema.certifications, certifications.map((name, i) => ({ id: i + 1, name, sortOrder: i }))],
    [
      schema.skills,
      [
        ...skills.software.map((name, i) => ({
          id: i + 1,
          kind: "software",
          name,
          sortOrder: i,
        })),
        ...skills.areas.map((name, i) => ({
          id: skills.software.length + i + 1,
          kind: "area",
          name,
          sortOrder: i,
        })),
      ],
    ],
    [schema.languages, languages.map((l, i) => ({ id: i + 1, ...l, sortOrder: i }))],
    [
      schema.courses,
      seedCourses.map((c, i) => ({
        id: i + 1,
        ...c,
        sortOrder: i,
        createdAt: SEED_DATE,
        updatedAt: SEED_DATE,
      })),
    ],
    [
      schema.lessons,
      seedLessons.map((l, i) => ({
        id: i + 1,
        courseId: 1,
        ...l,
        sortOrder: i,
        createdAt: SEED_DATE,
        updatedAt: SEED_DATE,
      })),
    ],
    [
      schema.templates,
      seedTemplates.map((tpl, i) => ({
        id: i + 1,
        ...tpl,
        sortOrder: i,
        createdAt: SEED_DATE,
        updatedAt: SEED_DATE,
      })),
    ],
    [schema.messages, []],
    [schema.rateLimits, []],
    [schema.auditLog, []],
    [schema.analyticsEvents, []],
    [schema.users, devUsers],
    [schema.assistantChunks, []],
    [schema.aiSuggestions, []],
  ]);

  const makeChain = (getRows: () => unknown[]) => {
    let limitCount: number | undefined;
    let offsetCount = 0;
    const execute = () => {
      const rows = getRows();
      const sliced = offsetCount > 0 ? rows.slice(offsetCount) : rows;
      return limitCount !== undefined ? sliced.slice(0, limitCount) : sliced;
    };
    const chain: Record<string, unknown> = {
      from(table: unknown) {
        return makeChain(() => {
          const base = tables.get(table) ?? [];
          return base;
        });
      },
      where() {
        return chain;
      },
      groupBy() {
        return chain;
      },
      having() {
        return chain;
      },
      orderBy() {
        return chain;
      },
      limit(n: number) {
        limitCount = n;
        return chain;
      },
      offset(n: number) {
        offsetCount = n;
        return chain;
      },
      onConflictDoUpdate() {
        return chain;
      },
      returning() {
        return chain;
      },
      // biome-ignore lint/suspicious/noThenProperty: Drizzle query builders are thenable
      then(onFulfilled?: (v: unknown) => unknown, onRejected?: (e: unknown) => unknown) {
        return Promise.resolve(execute()).then(onFulfilled, onRejected);
      },
    };
    return chain;
  };

  const mockDb = {
    $with(alias: string) {
      return {
        as() {
          return { alias, path: `${alias}.path`, rn: `${alias}.rn` };
        },
      };
    },
    with() {
      return {
        select() {
          return makeChain(() => []);
        },
      };
    },
    select(projection?: Record<string, unknown>) {
      const keys = projection ? Object.keys(projection) : [];
      if (projection && keys.length === 1 && ("n" in projection || "value" in projection)) {
        return {
          from(table: unknown) {
            return makeChain(() => {
              const count = (tables.get(table) ?? []).length;
              return [{ value: count, n: count }];
            });
          },
        };
      }
      if (projection && "epoch" in projection) {
        return {
          from(table: unknown) {
            return makeChain(() =>
              (tables.get(table) ?? []).map((row) => ({
                epoch: (row as { sessionEpoch?: number }).sessionEpoch ?? 0,
              })),
            );
          },
        };
      }
      if (projection && "updatedAt" in projection) {
        return {
          from(table: unknown) {
            return makeChain(() =>
              (tables.get(table) ?? []).map((row) => ({
                updatedAt: (row as { updatedAt?: Date }).updatedAt,
              })),
            );
          },
        };
      }
      if (!projection) {
        return {
          from(table: unknown) {
            return makeChain(() => tables.get(table) ?? []);
          },
        };
      }
      return makeChain(() => []);
    },
    selectDistinct() {
      return {
        from(table: unknown) {
          return makeChain(() => tables.get(table) ?? []);
        },
      };
    },
    insert(table: unknown) {
      return {
        values(val: unknown) {
          const store = tables.get(table);
          const inserted = Array.isArray(val) ? val : [val];
          if (store) {
            appendMockRows(table, store, inserted);
          }
          const resultChain: Record<string, unknown> = {
            onConflictDoUpdate() {
              return resultChain;
            },
            returning() {
              return Promise.resolve(
                inserted.map((row) => ({ count: 1, ...(row as Record<string, unknown>) })),
              );
            },
            // biome-ignore lint/suspicious/noThenProperty: Drizzle query builders are thenable
            then(onFulfilled?: (v: unknown) => unknown, onRejected?: (e: unknown) => unknown) {
              return Promise.resolve(inserted).then(onFulfilled, onRejected);
            },
          };
          return resultChain;
        },
      };
    },
    update() {
      return {
        set() {
          return makeChain(() => []);
        },
      };
    },
    delete() {
      return makeChain(() => []);
    },
    execute: async () => ({ rows: [] }),
    transaction: async <T>(fn: (tx: Db) => Promise<T>): Promise<T> => fn(mockDb as unknown as Db),
    query: new Proxy(
      {},
      {
        get: () => ({
          findMany: async () => [],
          findFirst: async () => null,
        }),
      },
    ),
  };

  return mockDb as unknown as Db;
}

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

async function buildDevMockDb(): Promise<Db> {
  if (process.env.NODE_ENV === "production") return createMockDb();
  const { email, password } = resolveInitialAdminCredentials();
  const passwordHash = await hashPassword(password);
  return createMockDb([
    {
      id: 1,
      email,
      name: site.name,
      passwordHash,
      role: "ADMIN",
      sessionEpoch: 0,
      createdAt: SEED_DATE,
    },
  ]);
}

async function initialize(): Promise<Db> {
  if (!process.env.DATABASE_URL && !process.env.VITEST) {
    console.warn("[AI Studio] Database not connected — using in-memory mock");
    return buildDevMockDb();
  }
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
    if (!process.env.VITEST) {
      console.warn("[AI Studio] Database unavailable — using in-memory mock");
      return createMockDb();
    }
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

/**
 * Pool del lado servidor para consultas raw ligeras (RAG del asistente IA).
 * Devuelve `undefined` si la base no está disponible: el sitio nunca se rompe.
 */
export async function tryGetPool(): Promise<Pool | undefined> {
  await getDb().catch(() => undefined);
  return client;
}
