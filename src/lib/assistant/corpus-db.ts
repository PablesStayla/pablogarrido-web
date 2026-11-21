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

/** sitio, sobre-mi y contacto (mezcla de settings + constantes estáticas). */
function profileChunks(rows: CorpusRows): CorpusChunk[] {
  const chunks: CorpusChunk[] = [];
  const add = makeAdd(chunks);
  const s = rows.settings;

  const siteName = s?.name ?? site.name;
  const availability = s?.availability ?? site.availability;
  const email = s?.email ?? site.email;

  add(
    "sitio",
    "/",
    "Perfil general de Pablo Garrido",
    `${siteName} — ${s?.title ?? site.title}. ${s?.tagline ?? site.tagline} Ubicación: ${
      s?.location ?? site.location
    }. ${availability}. Indicadores: ${stats.map((item) => `${item.value} ${item.label}`).join("; ")}.`,
  );
  add(
    "sobre-mi",
    "/#quien-soy",
    "Quién es Pablo",
    s
      ? `${s.aboutHeading}. ${[s.aboutP1, s.aboutP2, s.aboutP3].filter(Boolean).join(" ")}`
      : `${about.heading}. ${about.paragraphs.join(" ")}`,
  );
  add(
    "contacto",
    "/#contacto",
    "Contacto y disponibilidad",
    `${contact.text} Correo: ${email}. Disponibilidad: ${availability}. Mejor canal: correo directo.`,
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
      "/#experiencia",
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
      "/#educacion",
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
    "/#certificaciones",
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
    "/#habilidades",
    "Software, áreas e idiomas",
    `Software y herramientas: ${software.join(", ")}. Áreas: ${areas.join(", ")}. Idiomas: ${languages
      .map((item) => `${item.name} ${item.level}`)
      .join("; ")}.`,
  );
  return chunks;
}

/** Regla de visibilidad pública: publicado, sin borrar y sin programación futura. */
function isPublic(
  row: { status?: string; deletedAt?: Date | null; publishAt?: Date | null },
  now = new Date(),
): boolean {
  if (row.deletedAt) return false;
  if (row.status !== undefined && row.status !== "published") return false;
  if (row.publishAt && row.publishAt > now) return false;
  return true;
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

export async function buildCorpusFromDb(db: Db): Promise<CorpusChunk[]> {
  const now = new Date();
  const [settingsRow] = await db.select().from(schema.settings).limit(1);
  const [experience, education, certifications, skills, languages, projects, courses, templates] =
    await Promise.all([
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
      db
        .select()
        .from(schema.projects)
        .where(
          and(
            eq(schema.projects.status, "published"),
            isNull(schema.projects.deletedAt),
            or(isNull(schema.projects.publishAt), lte(schema.projects.publishAt, now)),
          ),
        )
        .orderBy(asc(schema.projects.sortOrder), asc(schema.projects.id)),
      db
        .select()
        .from(schema.courses)
        .where(
          and(
            eq(schema.courses.status, "published"),
            isNull(schema.courses.deletedAt),
            or(isNull(schema.courses.publishAt), lte(schema.courses.publishAt, now)),
          ),
        )
        .orderBy(asc(schema.courses.sortOrder), asc(schema.courses.id)),
      db
        .select()
        .from(schema.templates)
        .where(
          and(
            eq(schema.templates.status, "published"),
            isNull(schema.templates.deletedAt),
            or(isNull(schema.templates.publishAt), lte(schema.templates.publishAt, now)),
          ),
        )
        .orderBy(asc(schema.templates.sortOrder), asc(schema.templates.id)),
    ]);
  return mapRowsToCorpus({
    settings: settingsRow ?? null,
    experience,
    education,
    certifications,
    skills,
    languages,
    projects,
    courses,
    templates,
  });
}
