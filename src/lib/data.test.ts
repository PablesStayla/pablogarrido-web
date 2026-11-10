import { describe, expect, it, vi } from "vitest";

vi.mock("@/db", () => ({ getDb: vi.fn() }));

import { getDb } from "@/db";
import * as t from "@/db/schema";
import { projects as seedProjects } from "@/lib/content";
import {
  adminAllCourses,
  adminAllTemplates,
  adminCourseLessons,
  adminGetCourse,
  getCertificationsFromDb,
  getCourseBySlug,
  getProjectsFromDb,
  getPublishedCourses,
  getSkillsFromDb,
} from "./data";
import { makeTestDb } from "./test-db";

describe.skipIf(!process.env.TEST_DATABASE_URL)(
  "consultas públicas: tabla vacía vs. sembrada",
  () => {
    it("getProjectsFromDb: tabla vacía devuelve [] (no reaparece semilla)", async () => {
      const { db, cleanup } = await makeTestDb();
      try {
        expect(await getProjectsFromDb(db)).toEqual([]);
      } finally {
        await cleanup();
      }
    });

    it("getProjectsFromDb: tabla sembrada devuelve las filas de la BD", async () => {
      const { db, cleanup } = await makeTestDb();
      try {
        await db.insert(t.projects).values({ ...seedProjects[0], sortOrder: 0 });
        const rows = await getProjectsFromDb(db);
        expect(rows.length).toBeGreaterThan(0);
        expect(rows[0].title).toBe(seedProjects[0].title);
      } finally {
        await cleanup();
      }
    });

    it("getCertificationsFromDb: tabla vacía devuelve []", async () => {
      const { db, cleanup } = await makeTestDb();
      try {
        expect(await getCertificationsFromDb(db)).toEqual([]);
      } finally {
        await cleanup();
      }
    });

    it("getSkillsFromDb: tabla vacía devuelve { software: [], areas: [] }", async () => {
      const { db, cleanup } = await makeTestDb();
      try {
        expect(await getSkillsFromDb(db)).toEqual([]);
      } finally {
        await cleanup();
      }
    });
  },
);

describe.skipIf(!process.env.TEST_DATABASE_URL)(
  "consultas de administración: cursos, lecciones y plantillas",
  () => {
    it("adminAllCourses: devuelve los cursos ordenados por sortOrder e id", async () => {
      const { db, cleanup } = await makeTestDb();
      try {
        vi.mocked(getDb).mockResolvedValue(db);
        await db.insert(t.courses).values({
          slug: "curso-avanzado",
          title: "Curso avanzado",
          summary: "Segundo en el orden.",
          landingMd: "# Curso avanzado",
          priceClp: 60000,
          sortOrder: 2,
        });
        await db.insert(t.courses).values({
          slug: "curso-introductorio",
          title: "Curso introductorio",
          summary: "Primero en el orden.",
          landingMd: "# Curso introductorio",
          priceClp: 45000,
          sortOrder: 1,
        });

        const rows = await adminAllCourses();
        expect(rows.map((row) => row.slug)).toEqual(["curso-introductorio", "curso-avanzado"]);
      } finally {
        await cleanup();
      }
    });

    it("adminAllCourses: empate en sortOrder se resuelve por id ascendente", async () => {
      const { db, cleanup } = await makeTestDb();
      try {
        vi.mocked(getDb).mockResolvedValue(db);
        await db.insert(t.courses).values({
          slug: "curso-b",
          title: "Curso B",
          summary: "Resumen del curso B.",
          landingMd: "# Curso B",
          priceClp: 55000,
          sortOrder: 5,
        });
        await db.insert(t.courses).values({
          slug: "curso-a",
          title: "Curso A",
          summary: "Resumen del curso A.",
          landingMd: "# Curso A",
          priceClp: 45000,
          sortOrder: 5,
        });

        const rows = await adminAllCourses();
        expect(rows.map((row) => row.slug)).toEqual(["curso-b", "curso-a"]);
      } finally {
        await cleanup();
      }
    });

    it("adminGetCourse: lee por id y devuelve undefined si no existe", async () => {
      const { db, cleanup } = await makeTestDb();
      try {
        vi.mocked(getDb).mockResolvedValue(db);
        await db.insert(t.courses).values({
          id: 1,
          slug: "curso-unico",
          title: "Curso único",
          summary: "Resumen del curso.",
          landingMd: "# Curso único",
          priceClp: 45000,
        });

        const course = await adminGetCourse(1);
        expect(course?.slug).toBe("curso-unico");
        expect(course?.updatedAt).toBeInstanceOf(Date);
        expect(await adminGetCourse(999)).toBeUndefined();
      } finally {
        await cleanup();
      }
    });

    it("adminCourseLessons: filtra por courseId y ordena por sortOrder e id", async () => {
      const { db, cleanup } = await makeTestDb();
      try {
        vi.mocked(getDb).mockResolvedValue(db);
        await db.insert(t.courses).values({
          id: 1,
          slug: "curso-a",
          title: "Curso A",
          summary: "Resumen del curso A.",
          landingMd: "# Curso A",
          priceClp: 45000,
        });
        await db.insert(t.courses).values({
          id: 2,
          slug: "curso-b",
          title: "Curso B",
          summary: "Resumen del curso B.",
          landingMd: "# Curso B",
          priceClp: 55000,
        });
        await db.insert(t.lessons).values({
          courseId: 1,
          slug: "leccion-segunda",
          title: "Lección segunda",
          contentMd: "Contenido de la segunda lección.",
          sortOrder: 2,
        });
        await db.insert(t.lessons).values({
          courseId: 1,
          slug: "leccion-primera",
          title: "Lección primera",
          contentMd: "Contenido de la primera lección.",
          sortOrder: 1,
        });

        const lessons = await adminCourseLessons(1);
        expect(lessons.map((lesson) => lesson.slug)).toEqual([
          "leccion-primera",
          "leccion-segunda",
        ]);
        expect(await adminCourseLessons(2)).toEqual([]);
      } finally {
        await cleanup();
      }
    });

    it("adminAllTemplates: devuelve las plantillas registradas", async () => {
      const { db, cleanup } = await makeTestDb();
      try {
        vi.mocked(getDb).mockResolvedValue(db);
        await db.insert(t.templates).values({
          slug: "plantilla-balance",
          title: "Balance de masa — plantilla",
          descriptionMd: "Planilla para calcular balances de masa.",
          priceClp: 19900,
          fileName: "balance-masa.xlsx",
        });

        const rows = await adminAllTemplates();
        expect(rows).toHaveLength(1);
        expect(rows[0].slug).toBe("plantilla-balance");
      } finally {
        await cleanup();
      }
    });
  },
);

describe.skipIf(!process.env.TEST_DATABASE_URL)("consultas públicas de cursos", () => {
  it("getPublishedCourses: devuelve solo los publicados ordenados por sortOrder e id", async () => {
    const { db, cleanup } = await makeTestDb();
    try {
      vi.mocked(getDb).mockResolvedValue(db);
      await db.insert(t.courses).values({
        slug: "curso-borrador",
        title: "Borrador",
        summary: "No se debe mostrar en el catálogo.",
        landingMd: "# Borrador",
        priceClp: 10000,
        status: "draft",
        sortOrder: 0,
      });
      await db.insert(t.courses).values({
        slug: "curso-publicado-2",
        title: "Publicado dos",
        summary: "Segundo publicado.",
        landingMd: "# Publicado dos",
        priceClp: 20000,
        status: "published",
        sortOrder: 2,
      });
      await db.insert(t.courses).values({
        slug: "curso-publicado-1",
        title: "Publicado uno",
        summary: "Primero publicado.",
        landingMd: "# Publicado uno",
        priceClp: 15000,
        status: "published",
        sortOrder: 1,
      });

      const rows = await getPublishedCourses();
      expect(rows.map((row) => row.slug)).toEqual(["curso-publicado-1", "curso-publicado-2"]);
      expect(rows.every((row) => row.status === "published")).toBe(true);
    } finally {
      await cleanup();
    }
  });

  it("getCourseBySlug: devuelve el publicado por slug y undefined para borrador o inexistente", async () => {
    const { db, cleanup } = await makeTestDb();
    try {
      vi.mocked(getDb).mockResolvedValue(db);
      await db.insert(t.courses).values({
        slug: "curso-publicado",
        title: "Publicado",
        summary: "Resumen del curso publicado.",
        landingMd: "# Publicado",
        priceClp: 10000,
        status: "published",
        sortOrder: 0,
      });
      await db.insert(t.courses).values({
        slug: "curso-borrador",
        title: "Borrador",
        summary: "No publicado.",
        landingMd: "# Borrador",
        priceClp: 5000,
        status: "draft",
        sortOrder: 1,
      });

      const publicado = await getCourseBySlug("curso-publicado");
      expect(publicado?.slug).toBe("curso-publicado");
      expect(publicado?.status).toBe("published");
      expect(await getCourseBySlug("curso-borrador")).toBeUndefined();
      expect(await getCourseBySlug("no-existe")).toBeUndefined();
    } finally {
      await cleanup();
    }
  });
});
