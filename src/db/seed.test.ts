import { asc } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import * as t from "@/db/schema";
import { makeTestDb } from "@/lib/test-db";
import { seedIfEmpty } from "./seed";

/**
 * Prueba de la semilla: siembra el curso de ejemplo con sus lecciones y la
 * plantilla, y no duplica filas al ejecutarse sobre una base ya sembrada.
 */

describe.skipIf(!process.env.TEST_DATABASE_URL)(
  "seedIfEmpty: curso, lecciones y plantilla de ejemplo",
  () => {
    it("siembra el curso publicado con dos lecciones ordenadas y la plantilla", async () => {
      const { db, cleanup } = await makeTestDb();
      try {
        await seedIfEmpty(db);

        const courses = await db.select().from(t.courses);
        expect(courses).toHaveLength(2);
        expect(courses[0].slug).toBe("fundamentos-de-flotacion");
        expect(courses[0].status).toBe("published");
        expect(courses[0].priceClp).toBe(49990);
        expect(courses[0].sortOrder).toBe(0);

        const lessons = await db.select().from(t.lessons).orderBy(asc(t.lessons.sortOrder));
        expect(lessons.map((lesson) => lesson.slug)).toEqual([
          "introduccion-a-la-flotacion",
          "cinetica-de-flotacion",
        ]);
        expect(lessons.map((lesson) => lesson.sortOrder)).toEqual([0, 1]);
        expect(lessons.every((lesson) => lesson.courseId === courses[0].id)).toBe(true);

        const templates = await db.select().from(t.templates);
        expect(templates).toHaveLength(1);
        expect(templates[0].slug).toBe("balance-de-masa");
        expect(templates[0].fileName).toBe("balance-masa.xlsx");
        expect(templates[0].priceClp).toBe(9990);
        expect(templates[0].status).toBe("published");
        expect(templates[0].sortOrder).toBe(0);
      } finally {
        await cleanup();
      }
    });

    it("es idempotente: una segunda ejecución no duplica filas", async () => {
      const { db, cleanup } = await makeTestDb();
      try {
        await seedIfEmpty(db);
        await seedIfEmpty(db);

        const courses = await db.select().from(t.courses);
        const lessons = await db.select().from(t.lessons);
        const templates = await db.select().from(t.templates);
        expect(courses).toHaveLength(2);
        expect(lessons).toHaveLength(2);
        expect(templates).toHaveLength(1);
      } finally {
        await cleanup();
      }
    });
  },
);
