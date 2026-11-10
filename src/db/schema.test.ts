import { describe, expect, it } from "vitest";
import * as t from "@/db/schema";
import { makeTestDb } from "@/lib/test-db";

/**
 * Prueba de humo del esquema de cursos: cada tabla acepta su inserción mínima,
 * se lee de vuelta y los valores por defecto se materializan al insertar.
 */

describe.skipIf(!process.env.TEST_DATABASE_URL)("esquema de cursos: inserción y lectura", () => {
  it("courses: inserta una fila mínima y la lee con sus valores por defecto", async () => {
    const { db, cleanup } = await makeTestDb();
    try {
      await db.insert(t.courses).values({
        slug: "fundamentos-de-flotacion",
        title: "Fundamentos de flotación",
        summary: "Curso introductorio a la flotación de minerales.",
        landingMd: "## Contenido\n\nBalance de masa y cinética.",
        priceClp: 49000,
      });

      const rows = await db.select().from(t.courses);
      expect(rows).toHaveLength(1);
      const row = rows[0];
      expect(row.slug).toBe("fundamentos-de-flotacion");
      expect(row.title).toBe("Fundamentos de flotación");
      expect(row.summary).toBe("Curso introductorio a la flotación de minerales.");
      expect(row.landingMd).toBe("## Contenido\n\nBalance de masa y cinética.");
      expect(row.priceClp).toBe(49000);
      expect(row.status).toBe("draft");
      expect(row.sortOrder).toBe(0);
      expect(row.createdAt).toBeInstanceOf(Date);
      expect(row.updatedAt).toBeInstanceOf(Date);
    } finally {
      await cleanup();
    }
  });

  it("lessons: inserta una fila mínima y la lee con sus valores por defecto", async () => {
    const { db, cleanup } = await makeTestDb();
    try {
      const [course] = await db
        .insert(t.courses)
        .values({
          slug: "curso-fixture",
          title: "Curso fixture",
          summary: "Resumen del curso fixture.",
          landingMd: "# Curso fixture",
          priceClp: 10000,
        })
        .returning({ id: t.courses.id });
      await db.insert(t.lessons).values({
        courseId: course.id,
        slug: "introduccion",
        title: "Introducción",
        contentMd: "# Introducción\n\nQué es la flotación.",
      });

      const rows = await db.select().from(t.lessons);
      expect(rows).toHaveLength(1);
      const row = rows[0];
      expect(row.courseId).toBe(course.id);
      expect(row.slug).toBe("introduccion");
      expect(row.title).toBe("Introducción");
      expect(row.contentMd).toBe("# Introducción\n\nQué es la flotación.");
      expect(row.sortOrder).toBe(0);
      expect(row.createdAt).toBeInstanceOf(Date);
      expect(row.updatedAt).toBeInstanceOf(Date);
    } finally {
      await cleanup();
    }
  });

  it("templates: inserta una fila mínima y la lee con sus valores por defecto", async () => {
    const { db, cleanup } = await makeTestDb();
    try {
      await db.insert(t.templates).values({
        slug: "balance-de-masa",
        title: "Balance de masa — plantilla",
        descriptionMd: "Planilla para calcular balances de masa.",
        priceClp: 19900,
        fileName: "balance-masa.xlsx",
      });

      const rows = await db.select().from(t.templates);
      expect(rows).toHaveLength(1);
      const row = rows[0];
      expect(row.slug).toBe("balance-de-masa");
      expect(row.title).toBe("Balance de masa — plantilla");
      expect(row.descriptionMd).toBe("Planilla para calcular balances de masa.");
      expect(row.priceClp).toBe(19900);
      expect(row.fileName).toBe("balance-masa.xlsx");
      expect(row.status).toBe("draft");
      expect(row.sortOrder).toBe(0);
      expect(row.createdAt).toBeInstanceOf(Date);
      expect(row.updatedAt).toBeInstanceOf(Date);
    } finally {
      await cleanup();
    }
  });

  it("courses: rechaza un slug duplicado (índice único)", async () => {
    const { db, cleanup } = await makeTestDb();
    try {
      await db.insert(t.courses).values({
        slug: "fundamentos-de-flotacion",
        title: "Fundamentos de flotación",
        summary: "Resumen.",
        landingMd: "# Contenido",
        priceClp: 49000,
      });
      await expect(
        db.insert(t.courses).values({
          slug: "fundamentos-de-flotacion",
          title: "Duplicado",
          summary: "Resumen duplicado.",
          landingMd: "# Duplicado",
          priceClp: 1000,
        }),
      ).rejects.toThrow();
    } finally {
      await cleanup();
    }
  });

  it("templates: rechaza un slug duplicado (índice único)", async () => {
    const { db, cleanup } = await makeTestDb();
    try {
      await db.insert(t.templates).values({
        slug: "balance-de-masa",
        title: "Balance de masa — plantilla",
        descriptionMd: "Planilla.",
        priceClp: 19900,
        fileName: "balance-masa.xlsx",
      });
      await expect(
        db.insert(t.templates).values({
          slug: "balance-de-masa",
          title: "Duplicada",
          descriptionMd: "Duplicada.",
          priceClp: 100,
          fileName: "duplicada.xlsx",
        }),
      ).rejects.toThrow();
    } finally {
      await cleanup();
    }
  });
});
