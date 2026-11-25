/**
 * Corpus del asistente IA construido desde la base de datos (lo publicado en
 * /admin), con fallback a las semillas editoriales estáticas cuando una
 * sección no tiene filas — mismo criterio que el sitio público.
 *
 * Diseño:
 * - Los generadores por sección son independientes y pequeños; `mapRowsToCorpus`
 *   solo compone. Es PURA (rows → chunks): probables sin BD.
 * - `buildCorpusFromDb` trae las filas con drizzle (misma conexión del panel).
 * - El contenido editorial no editable (especialidades, CV, fundamentos,
 *   FONDECYT) sale de `editorialChunks()`.
 * - Cursos/plantillas: publicadas de BD + semillas publicadas cuyo slug no
 *   exista en BD (un draft con el mismo slug oculta la semilla).
 * - Solo contenido público: nunca users/messages/audit_log/rate_limits/
 *   analytics_events.
 */
import { and, asc, eq, isNull, lte, or } from "drizzle-orm";
import type { Db } from "@/db";
import * as schema from "@/db/schema";
import { type CorpusChunk, compact, editorialChunks } from "@/lib/assistant/corpus";
import {
  about,
  contact,
  seedCourses,
  seedTemplates,
  site,
  certifications as staticCertifications,
  education as staticEducation,
  experience as staticExperience,
  languages as staticLanguages,
  projects as staticProjects,
  skills as staticSkills,
  stats,
} from "@/lib/content";

export type SettingsRow = typeof schema.settings.$inferSelect;
export type ExperienceRow = typeof schema.experience.$inferSelect;
export type EducationRow = typeof schema.education.$inferSelect;
export type CertificationRow = typeof schema.certifications.$inferSelect;
export type SkillRow = typeof schema.skills.$inferSelect;
export type LanguageRow = typeof schema.languages.$inferSelect;
export type ProjectRow = typeof schema.projects.$inferSelect;
export type CourseRow = typeof schema.courses.$inferSelect;
export type TemplateRow = typeof schema.templates.$inferSelect;

export type CorpusRows = {
  settings: SettingsRow | null;
  experience: ExperienceRow[];
  education: EducationRow[];
  certifications: CertificationRow[];
  skills: SkillRow[];
  languages: LanguageRow[];
  projects: ProjectRow[];
  courses: CourseRow[];
  templates: TemplateRow[];
};

function makeAdd(chunks: CorpusChunk[]) {
  return (kind: string, locator: string, title: string, body: string) => {
    const clean = compact(body);
    if (clean.length >= 12) chunks.push({ kind, locator, title, body: clean });
  };
}

function resolveProfileText(settings: SettingsRow | null) {
  if (!settings) {
    return {
      name: site.name,
      title: site.title,
      tagline: site.tagline,
      location: site.location,
      availability: site.availability,
      email: site.email,
      aboutBody: `${about.heading}. ${about.paragraphs.join(" ")}`,
    };
  }
  const paragraphs = [settings.aboutP1, settings.aboutP2, settings.aboutP3].filter(Boolean);
  return {
    name: settings.name,
    title: settings.title,
    tagline: settings.tagline,
    location: settings.location,
    availability: settings.availability,
    email: settings.email,
    aboutBody: `${settings.aboutHeading}. ${paragraphs.join(" ")}`,
  };
}

/** sitio, sobre-mi y contacto (mezcla de settings + constantes estáticas). */
function profileChunks(rows: CorpusRows): CorpusChunk[] {
  const chunks: CorpusChunk[] = [];
  const add = makeAdd(chunks);
  const p = resolveProfileText(rows.settings);
  const statsSummary = stats.map((item) => `${item.value} ${item.label}`).join("; ");

  add(
    "sitio",
    "/",
    "Perfil general de Pablo Garrido",
    `${p.name} — ${p.title}. ${p.tagline} Ubicación: ${p.location}. ${p.availability}. Indicadores: ${statsSummary}.`,
  );
  add("sobre-mi", "/#sobre-mi", "Quién es Pablo", p.aboutBody);
  add(
    "contacto",
    "/#contacto",
    "Contacto y disponibilidad",
    `${contact.text} Correo: ${p.email}. Disponibilidad: ${p.availability}. Mejor canal: correo directo.`,
  );
  return chunks;
}

function experienceChunks(rows: CorpusRows): CorpusChunk[] {
  const chunks: CorpusChunk[] = [];
  const add = makeAdd(chunks);
  const experience = rows.experience.length > 0 ? rows.experience : staticExperience;
  for (const item of experience)
    add(
      "experiencia",
      "/cv#experiencia",
      `${item.role} — ${item.period}`,
      `${item.period} · ${item.role} — ${item.company}. ${item.highlights.join(" · ")}`,
    );
  return chunks;
}

function educationChunks(rows: CorpusRows): CorpusChunk[] {
  const chunks: CorpusChunk[] = [];
  const add = makeAdd(chunks);
  const education = rows.education.length > 0 ? rows.education : staticEducation;
  for (const item of education)
    add(
      "educacion",
      "/cv#formacion",
      `${item.degree} — ${item.school}`,
      `${item.period} · ${item.degree}, ${item.school}. ${item.note}`,
    );
  return chunks;
}

function certificationsChunks(rows: CorpusRows): CorpusChunk[] {
  const chunks: CorpusChunk[] = [];
  const add = makeAdd(chunks);
  const certifications =
    rows.certifications.length > 0
      ? rows.certifications.map((item) => item.name)
      : staticCertifications;
  add(
    "certificaciones",
    "/cv#certificaciones",
    "Certificaciones",
    `Certificaciones: ${certifications.join("; ")}.`,
  );
  return chunks;
}

function skillsChunks(rows: CorpusRows): CorpusChunk[] {
  const chunks: CorpusChunk[] = [];
  const add = makeAdd(chunks);
  const software =
    rows.skills.length > 0
      ? rows.skills.filter((item) => item.kind === "software").map((item) => item.name)
      : staticSkills.software;
  const areas =
    rows.skills.length > 0
      ? rows.skills.filter((item) => item.kind === "area").map((item) => item.name)
      : staticSkills.areas;
  const languages = rows.languages.length > 0 ? rows.languages : staticLanguages;
  add(
    "habilidades",
    "/cv#competencias",
    "Software, áreas e idiomas",
    `Software y herramientas: ${software.join(", ")}. Áreas: ${areas.join(", ")}. Idiomas: ${languages
      .map((item) => `${item.name} ${item.level}`)
      .join("; ")}.`,
  );
  return chunks;
}

function isFutureDate(date: Date | null | undefined, now: Date): boolean {
  return date instanceof Date && date > now;
}

/** Regla de visibilidad pública: publicado, sin borrar y sin programación futura. */
function isPublic(
  row: { status?: string; deletedAt?: Date | null; publishAt?: Date | null },
  now = new Date(),
): boolean {
  if (row.deletedAt) return false;
  if (row.status && row.status !== "published") return false;
  return !isFutureDate(row.publishAt, now);
}

function projectsChunks(rows: CorpusRows): CorpusChunk[] {
  const chunks: CorpusChunk[] = [];
  const add = makeAdd(chunks);
  const projects =
    rows.projects.length > 0 ? rows.projects.filter((item) => isPublic(item)) : staticProjects;
  for (const item of projects)
    add(
      "proyecto",
      "/proyectos",
      item.title,
      `${item.year} · ${item.category}. ${item.summary} Tags: ${item.tags.join(", ")}.`,
    );
  return chunks;
}

/** Merge por slug: BD publicada + semillas publicadas ausentes de la BD. */
function catalogChunks(rows: CorpusRows): CorpusChunk[] {
  const chunks: CorpusChunk[] = [];
  const add = makeAdd(chunks);

  const courseSlugs = new Set(rows.courses.map((item) => item.slug));
  const courses = [
    ...rows.courses.filter((item) => isPublic(item)),
    ...seedCourses.filter((item) => isPublic(item) && !courseSlugs.has(item.slug)),
  ];
  for (const course of courses)
    add("curso", `/cursos/${course.slug}`, `Curso: ${course.title}`, course.summary);

  const templateSlugs = new Set(rows.templates.map((item) => item.slug));
  const templates = [
    ...rows.templates.filter((item) => isPublic(item)),
    ...seedTemplates.filter((item) => isPublic(item) && !templateSlugs.has(item.slug)),
  ];
  for (const item of templates)
    add(
      "plantilla",
      "/cursos",
      `Plantilla: ${item.title}`,
      `${item.descriptionMd} Disponible en /cursos.`,
    );
  return chunks;
}

export function mapRowsToCorpus(rows: CorpusRows): CorpusChunk[] {
  return [
    ...profileChunks(rows),
    ...experienceChunks(rows),
    ...educationChunks(rows),
    ...certificationsChunks(rows),
    ...skillsChunks(rows),
    ...projectsChunks(rows),
    ...catalogChunks(rows),
    ...editorialChunks(),
  ];
}

async function fetchProfileTables(db: Db) {
  const [settingsRows, experience, education, certifications, skills, languages] =
    await Promise.all([
      db.select().from(schema.settings).limit(1),
      db
        .select()
        .from(schema.experience)
        .where(isNull(schema.experience.deletedAt))
        .orderBy(asc(schema.experience.sortOrder)),
      db
        .select()
        .from(schema.education)
        .where(isNull(schema.education.deletedAt))
        .orderBy(asc(schema.education.sortOrder)),
      db
        .select()
        .from(schema.certifications)
        .where(isNull(schema.certifications.deletedAt))
        .orderBy(asc(schema.certifications.sortOrder)),
      db
        .select()
        .from(schema.skills)
        .where(isNull(schema.skills.deletedAt))
        .orderBy(asc(schema.skills.sortOrder)),
      db
        .select()
        .from(schema.languages)
        .where(isNull(schema.languages.deletedAt))
        .orderBy(asc(schema.languages.sortOrder)),
    ]);
  return {
    settings: settingsRows[0] ?? null,
    experience,
    education,
    certifications,
    skills,
    languages,
  };
}

function publishedFilter(
  table: typeof schema.projects | typeof schema.courses | typeof schema.templates,
  now: Date,
) {
  return and(
    eq(table.status, "published"),
    isNull(table.deletedAt),
    or(isNull(table.publishAt), lte(table.publishAt, now)),
  );
}

async function fetchPublishedCatalog(db: Db, now: Date) {
  const [projects, courses, templates] = await Promise.all([
    db
      .select()
      .from(schema.projects)
      .where(publishedFilter(schema.projects, now))
      .orderBy(asc(schema.projects.sortOrder), asc(schema.projects.id)),
    db
      .select()
      .from(schema.courses)
      .where(publishedFilter(schema.courses, now))
      .orderBy(asc(schema.courses.sortOrder), asc(schema.courses.id)),
    db
      .select()
      .from(schema.templates)
      .where(publishedFilter(schema.templates, now))
      .orderBy(asc(schema.templates.sortOrder), asc(schema.templates.id)),
  ]);
  return { projects, courses, templates };
}

export async function buildCorpusFromDb(db: Db): Promise<CorpusChunk[]> {
  const now = new Date();
  const [profile, catalog] = await Promise.all([
    fetchProfileTables(db),
    fetchPublishedCatalog(db, now),
  ]);
  return mapRowsToCorpus({ ...profile, ...catalog });
}
