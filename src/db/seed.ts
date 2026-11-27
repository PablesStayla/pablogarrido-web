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
import * as t from "./schema";
import type { Db } from "./types";

type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

/** El orden de los arreglos de content.ts fija `sortOrder`. */
const withOrder = <T extends object>(items: T[]) =>
  items.map((item, index) => ({ ...item, sortOrder: index }));

async function insertAdminUser(tx: Tx): Promise<void> {
  const { email, password } = resolveInitialAdminCredentials();
  await tx
    .insert(t.users)
    .values({ email, name: site.name, passwordHash: await hashPassword(password) });
}

async function insertSettings(tx: Tx): Promise<void> {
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
}

async function insertOrderedContent(tx: Tx): Promise<void> {
  await tx.insert(t.projects).values(withOrder(projects));
  await tx.insert(t.experience).values(withOrder(experience));
  await tx.insert(t.education).values(withOrder(education));
  await tx
    .insert(t.certifications)
    .values(certifications.map((name, index) => ({ name, sortOrder: index })));
}

async function insertSkills(tx: Tx): Promise<void> {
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
}

async function insertLanguages(tx: Tx): Promise<void> {
  await tx.insert(t.languages).values(withOrder(languages));
}

async function insertSampleMessages(tx: Tx): Promise<void> {
  if (sampleMessages.length > 0) {
    await tx.insert(t.messages).values(sampleMessages);
  }
}

/**
 * Cursos de ejemplo: las lecciones referencian el primer curso sembrado
 * (la semilla define uno solo) y el orden de los arreglos fija sortOrder.
 */
async function insertCoursesAndLessons(tx: Tx): Promise<void> {
  const seededCourses = await tx
    .insert(t.courses)
    .values(withOrder(seedCourses))
    .returning({ id: t.courses.id });

  const seededCourse = seededCourses[0];
  if (seededCourse && seedLessons.length > 0) {
    await tx
      .insert(t.lessons)
      .values(withOrder(seedLessons).map((lesson) => ({ ...lesson, courseId: seededCourse.id })));
  }
}

async function insertTemplates(tx: Tx): Promise<void> {
  await tx.insert(t.templates).values(withOrder(seedTemplates));
}

async function insertSeedAudit(tx: Tx): Promise<void> {
  await tx.insert(t.auditLog).values({
    userEmail: "sistema",
    action: "inicializó",
    entity: "base de datos",
    detail: "Contenido inicial sembrado desde src/lib/content.ts",
    event: "system.seed",
  });
}

/**
 * Siembra la base de datos la primera vez que se crea (transacción atómica).
 * El contenido inicial proviene de src/lib/content.ts.
 */
export async function seedIfEmpty(db: Db): Promise<void> {
  const existing = await db.select({ id: t.users.id }).from(t.users).limit(1);
  if (existing.length > 0) return;

  await db.transaction(async (tx) => {
    await insertAdminUser(tx);
    await insertSettings(tx);
    await insertOrderedContent(tx);
    await insertSkills(tx);
    await insertLanguages(tx);
    await insertSampleMessages(tx);
    await insertCoursesAndLessons(tx);
    await insertTemplates(tx);
    await insertSeedAudit(tx);
  });
}

/**
 * Sincroniza la cuenta de administrador configurada en el entorno (ADMIN_EMAIL y
 * ADMIN_PASSWORD) asegurando que exista en la BD y tenga el hash actualizado.
 * Se realiza con un upsert atómico nativo de PostgreSQL compatible con poolers transaccionales.
 */
export async function ensureAdminUser(db: Db): Promise<void> {
  const { email, password } = resolveInitialAdminCredentials();
  const passwordHash = await hashPassword(password);

  await db
    .insert(t.users)
    .values({
      email,
      name: site.name,
      passwordHash,
    })
    .onConflictDoUpdate({
      target: t.users.email,
      set: { passwordHash },
    });
}
