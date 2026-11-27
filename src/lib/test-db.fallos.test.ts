import { Pool } from "pg";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Rutas de error de makeTestDb: una migración rota o desalineada debe revertir,
 * eliminar el esquema aislado y relanzar el error (sin dejar esquemas huérfanos).
 * El UUID fijo permite saber qué esquema se creó; las lecturas de migraciones se
 * sustituyen por nombre de archivo desde `lecturas.reemplazos`.
 */
const lecturas = vi.hoisted(() => ({
  uuid: "00000000-0000-4000-8000-0000000000aa",
  reemplazos: new Map<string, string>(),
}));

vi.mock("node:crypto", async (importOriginal) => ({
  ...(await importOriginal<typeof import("node:crypto")>()),
  randomUUID: () => lecturas.uuid,
}));

vi.mock("node:fs", async (importOriginal) => {
  const real = await importOriginal<typeof import("node:fs")>();
  const leer = real.readFileSync as (...argumentos: unknown[]) => unknown;
  return {
    ...real,
    readFileSync: (ruta: unknown, ...resto: unknown[]) => {
      const reemplazo = [...lecturas.reemplazos].find(([archivo]) =>
        String(ruta).endsWith(archivo),
      );
      return reemplazo ? reemplazo[1] : leer(ruta, ...resto);
    },
  };
});

import { makeTestDb } from "./test-db";

const url = process.env.TEST_DATABASE_URL;
const ESQUEMA = `test_${lecturas.uuid.replaceAll("-", "")}`;

async function conPool<T>(accion: (pool: Pool) => Promise<T>): Promise<T> {
  const pool = new Pool({ connectionString: url, max: 1 });
  try {
    return await accion(pool);
  } finally {
    await pool.end();
  }
}

const esquemaExiste = () =>
  conPool(async (pool) => {
    const { rows } = await pool.query("select 1 from pg_namespace where nspname = $1", [ESQUEMA]);
    return rows.length > 0;
  });

const borrarEsquema = () =>
  conPool((pool) => pool.query(`DROP SCHEMA IF EXISTS "${ESQUEMA}" CASCADE`));

describe.skipIf(!url)("makeTestDb: limpieza y rutas de error", () => {
  beforeEach(async () => {
    lecturas.reemplazos.clear();
    await borrarEsquema();
  });
  afterAll(borrarEsquema);

  it("cleanup elimina el esquema aislado", async () => {
    const { cleanup } = await makeTestDb();
    expect(await esquemaExiste()).toBe(true);
    await cleanup();
    expect(await esquemaExiste()).toBe(false);
  });

  it("una migración con SQL inválido revierte, elimina el esquema y relanza el error", async () => {
    lecturas.reemplazos.set("0005_ai_suggestions.sql", "SELECT * FROM tabla_que_no_existe;");
    await expect(makeTestDb()).rejects.toThrow(/tabla_que_no_existe/);
    expect(await esquemaExiste()).toBe(false);
  });

  it("avisa con claridad si la 0004 deja de calificar la referencia pública", async () => {
    lecturas.reemplazos.set("0004_lessons_course_fk.sql", "SELECT 1;");
    await expect(makeTestDb()).rejects.toThrow(
      '0004 no contiene "public"."courses"; ajustar el fixture test-db.ts',
    );
    expect(await esquemaExiste()).toBe(false);
  });
});
