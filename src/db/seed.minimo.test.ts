import { afterEach, describe, expect, it, vi } from "vitest";
import * as t from "@/db/schema";
import { makeTestDb } from "@/lib/test-db";

/**
 * La semilla con contenido reducido: los valores por defecto (párrafos que
 * faltan → "") y las secciones que se omiten (sin mensajes de ejemplo ni
 * lecciones) no dependen de que el contenido real las traiga.
 */
type Contenido = typeof import("@/lib/content");

async function prepararCon(cambios: (real: Contenido) => Partial<Contenido>) {
  vi.resetModules();
  vi.doMock("@/lib/content", async (importOriginal) => {
    const real = await importOriginal<Contenido>();
    return { ...real, ...cambios(real) };
  });
  const { seedIfEmpty } = await import("./seed");
  const { db, cleanup } = await makeTestDb();
  return { db, cleanup, sembrar: () => seedIfEmpty(db) };
}

describe.skipIf(!process.env.TEST_DATABASE_URL)("seedIfEmpty con contenido reducido", () => {
  afterEach(() => {
    vi.doUnmock("@/lib/content");
    vi.resetModules();
  });

  it("completa con cadenas vacías los párrafos que faltan y omite mensajes y lecciones", async () => {
    const { db, cleanup, sembrar } = await prepararCon((real) => ({
      about: { ...real.about, paragraphs: ["solo uno"] },
      sampleMessages: [],
      seedLessons: [],
    }));
    try {
      await sembrar();
      const [ajustes] = await db.select().from(t.settings);
      expect(ajustes).toMatchObject({ aboutP1: "solo uno", aboutP2: "", aboutP3: "" });
      expect(await db.select().from(t.messages)).toHaveLength(0);
      expect(await db.select().from(t.lessons)).toHaveLength(0);
      expect((await db.select().from(t.courses)).length).toBeGreaterThan(0);
    } finally {
      await cleanup();
    }
  });

  it("siembra los mensajes de ejemplo cuando el contenido los trae", async () => {
    const mensajes = [
      { name: "Ana", email: "ana@example.com", body: "Hola", read: false },
      { name: "Luis", email: "luis@example.com", body: "Consulta", read: true },
    ];
    const { db, cleanup, sembrar } = await prepararCon(() => ({ sampleMessages: mensajes }));
    try {
      await sembrar();
      const filas = await db.select().from(t.messages);
      expect(filas.map(({ name, email, body, read }) => ({ name, email, body, read }))).toEqual(
        mensajes,
      );
    } finally {
      await cleanup();
    }
  });

  it("sin párrafos, el primero también queda vacío", async () => {
    const { db, cleanup, sembrar } = await prepararCon((real) => ({
      about: { ...real.about, paragraphs: [] },
    }));
    try {
      await sembrar();
      const [ajustes] = await db.select().from(t.settings);
      expect(ajustes).toMatchObject({ aboutP1: "", aboutP2: "", aboutP3: "" });
    } finally {
      await cleanup();
    }
  });

  it("sin cursos de ejemplo la semilla falla y la transacción no deja filas a medias", async () => {
    const { db, cleanup, sembrar } = await prepararCon(() => ({ seedCourses: [] }));
    try {
      await expect(sembrar()).rejects.toThrow("at least one value");
      for (const tabla of [t.users, t.settings, t.projects, t.courses, t.auditLog]) {
        expect(await db.select().from(tabla)).toHaveLength(0);
      }
    } finally {
      await cleanup();
    }
  });
});
