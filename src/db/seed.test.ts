import { asc } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import * as t from "@/db/schema";
import {
  about,
  certifications,
  education,
  experience,
  languages,
  projects,
  sampleMessages,
  seedCourses,
  seedLessons,
  seedTemplates,
  site,
  skills,
} from "@/lib/content";
import { resolveInitialAdminCredentials } from "@/lib/seed-credentials";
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

describe.skipIf(!process.env.TEST_DATABASE_URL)(
  "seedIfEmpty: caracterización de todas las tablas",
  () => {
    const ordenado = <T extends { sortOrder: number }>(filas: T[]) =>
      [...filas].sort((a, b) => a.sortOrder - b.sortOrder);
    const indices = (largo: number) => Array.from({ length: largo }, (_, i) => i);

    it("siembra cada tabla con el contenido de src/lib/content.ts y su orden", async () => {
      const { db, cleanup } = await makeTestDb();
      try {
        await seedIfEmpty(db);

        const conOrden = {
          projects: [await db.select().from(t.projects), projects.length],
          experience: [await db.select().from(t.experience), experience.length],
          education: [await db.select().from(t.education), education.length],
          certifications: [await db.select().from(t.certifications), certifications.length],
          languages: [await db.select().from(t.languages), languages.length],
          courses: [await db.select().from(t.courses), seedCourses.length],
          templates: [await db.select().from(t.templates), seedTemplates.length],
        } as const;
        for (const [tabla, [filas, esperadas]] of Object.entries(conOrden)) {
          expect(filas, tabla).toHaveLength(esperadas as number);
          expect(
            ordenado(filas as Array<{ sortOrder: number }>).map((fila) => fila.sortOrder),
            tabla,
          ).toEqual(indices(esperadas as number));
        }

        const [ajustes] = await db.select().from(t.settings);
        expect(ajustes).toMatchObject({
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
        });

        const habilidades = ordenado(await db.select().from(t.skills));
        expect(habilidades.filter((fila) => fila.kind === "software").map((f) => f.name)).toEqual(
          skills.software,
        );
        expect(habilidades.filter((fila) => fila.kind === "area").map((f) => f.name)).toEqual(
          skills.areas,
        );
        expect((await db.select().from(t.messages)).length).toBe(sampleMessages.length);
      } finally {
        await cleanup();
      }
    });

    it("crea el administrador inicial, las lecciones del primer curso y la auditoría", async () => {
      const { db, cleanup } = await makeTestDb();
      try {
        await seedIfEmpty(db);
        const { email, password } = resolveInitialAdminCredentials();

        const usuarios = await db.select().from(t.users);
        expect(usuarios).toHaveLength(1);
        expect(usuarios[0].email).toBe(email);
        expect(usuarios[0].name).toBe(site.name);
        expect(usuarios[0].passwordHash).not.toBe("");
        expect(usuarios[0].passwordHash).not.toContain(password);

        const cursos = ordenado(await db.select().from(t.courses));
        const lecciones = ordenado(await db.select().from(t.lessons));
        expect(lecciones).toHaveLength(seedLessons.length);
        expect(lecciones.every((leccion) => leccion.courseId === cursos[0].id)).toBe(true);

        const auditoria = await db.select().from(t.auditLog);
        expect(auditoria).toHaveLength(1);
        expect(auditoria[0]).toMatchObject({
          userEmail: "sistema",
          action: "inicializó",
          entity: "base de datos",
          event: "system.seed",
        });
      } finally {
        await cleanup();
      }
    });
  },
);
