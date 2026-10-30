import { eq, sql } from "drizzle-orm";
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
import { hashPassword } from "@/lib/password";
import { resolveInitialAdminCredentials } from "@/lib/seed-credentials";
import type { Db } from "./index";
import * as t from "./schema";

/**
 * Siembra la base de datos la primera vez que se crea (transacción atómica).
 * El contenido inicial proviene de src/lib/content.ts.
 */
export async function seedIfEmpty(db: Db): Promise<void> {
  await db.transaction(async (tx) => {
    // Dos instancias serverless pueden inicializar el panel a la vez.
    // El bloqueo transaccional serializa la semilla y se libera al hacer
    // COMMIT/ROLLBACK; nunca debe usarse un lock de sesión del pool.
    await tx.execute(sql`select pg_advisory_xact_lock(1413888540)`);
    const existing = await tx.select({ id: t.users.id }).from(t.users).limit(1);
    if (existing.length > 0) return;

    const { email, password } = resolveInitialAdminCredentials();

    await tx
      .insert(t.users)
      .values({ email, name: site.name, passwordHash: await hashPassword(password) });

    await tx.insert(t.settings).values({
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

    await tx
      .insert(t.projects)
      .values(projects.map((project, index) => ({ ...project, sortOrder: index })));

    await tx
      .insert(t.experience)
      .values(experience.map((item, index) => ({ ...item, sortOrder: index })));

    await tx
      .insert(t.education)
      .values(education.map((item, index) => ({ ...item, sortOrder: index })));

    await tx
      .insert(t.certifications)
      .values(certifications.map((name, index) => ({ name, sortOrder: index })));

    await tx.insert(t.skills).values([
      ...skills.software.map((name, index) => ({
        kind: "software" as const,
        name,
        sortOrder: index,
      })),
      ...skills.areas.map((name, index) => ({
        kind: "area" as const,
        name,
        sortOrder: index,
      })),
    ]);

    await tx
      .insert(t.languages)
      .values(languages.map((item, index) => ({ ...item, sortOrder: index })));

    if (sampleMessages.length > 0) {
      await tx.insert(t.messages).values(sampleMessages);
    }

    // Cursos de ejemplo: las lecciones referencian el primer curso sembrado
    // (la semilla define uno solo) y el orden de los arreglos fija sortOrder.
    const seededCourses = await tx
      .insert(t.courses)
      .values(seedCourses.map((course, index) => ({ ...course, sortOrder: index })))
      .returning({ id: t.courses.id });

    const seededCourse = seededCourses[0];
    if (seededCourse && seedLessons.length > 0) {
      await tx.insert(t.lessons).values(
        seedLessons.map((lesson, index) => ({
          ...lesson,
          courseId: seededCourse.id,
          sortOrder: index,
        })),
      );
    }

    await tx
      .insert(t.templates)
      .values(seedTemplates.map((template, index) => ({ ...template, sortOrder: index })));

    await tx.insert(t.auditLog).values({
      userEmail: "sistema",
      action: "inicializó",
      entity: "base de datos",
      detail: "Contenido inicial sembrado desde src/lib/content.ts",
      event: "system.seed",
    });
  });
}

/**
 * Sincroniza la cuenta de administrador configurada en el entorno (ADMIN_EMAIL y
 * ADMIN_PASSWORD) asegurando que exista en la BD y tenga el hash actualizado.
 */
export async function ensureAdminUser(db: Db): Promise<void> {
  const { email, password } = resolveInitialAdminCredentials();
  const passwordHash = await hashPassword(password);

  await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(1413888541)`);
    const existing = await tx.select().from(t.users).where(eq(t.users.email, email)).limit(1);
    if (existing.length === 0) {
      await tx.insert(t.users).values({
        email,
        name: site.name,
        passwordHash,
      });
    } else {
      await tx.update(t.users).set({ passwordHash }).where(eq(t.users.email, email));
    }
  });
}
