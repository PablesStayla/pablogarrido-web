import {
  and,
  asc,
  count,
  desc,
  eq,
  gt,
  gte,
  ilike,
  inArray,
  isNotNull,
  isNull,
  lte,
  max,
  or,
  type SQL,
  sql,
} from "drizzle-orm";
import type { PgColumn } from "drizzle-orm/pg-core";
import { unstable_cache } from "next/cache";
import { cache } from "react";
import { type Db, getDb } from "@/db";
import * as t from "@/db/schema";
import { countPendingSuggestions, listSuggestions } from "@/lib/ai-suggestions";
import { about, skills as seedSkills, site } from "@/lib/content";
import { parseVersionDiff, type VersionRecord } from "@/lib/content-history";
import {
  fallbackCertifications,
  fallbackCourseBySlug,
  fallbackEducation,
  fallbackExperience,
  fallbackLanguages,
  fallbackProjectBySlug,
  fallbackProjects,
  fallbackPublishedCourses,
  fallbackPublishedTemplates,
  isUnconfiguredDatabaseError,
} from "@/lib/fallback-content";
import { quiet } from "@/lib/log";
import { hashPurchaseToken } from "@/lib/purchase-token";
import type { PurchaseStatus } from "@/lib/purchases";
import { slugify } from "@/lib/slug";
import type { TrashTable } from "@/lib/trash";

// Contenido estático (no administrado desde el panel)
export { specialities, stats, techStack } from "@/lib/content";

/**
 * Capa de acceso a datos (PostgreSQL/Supabase; SQLite solo en legacy/).
 *
 * Las lecturas públicas combinan dos cachés:
 * - `unstable_cache` (Data Cache de Next): compartido entre peticiones e
 *   instancias serverless, con TTL de seguridad de 300 s e invalidación fina
 *   por tags (`revalidateTag` desde el panel al editar contenido). Los errores
 *   de BD nunca se cachean: el fallback a contenido semilla vive fuera.
 * - `cache()` de React: deduplica por render (RSC request).
 * Si la BD no responde, el sitio público nunca se rompe: cae a la semilla.
 */

const PUBLIC_DATA_TTL = 300;

/**
 * Envuelve `unstable_cache`. En desarrollo (y por tanto en los E2E, que corren
 * `next dev`) la caché se omite: los servidores locales no persisten Data Cache
 * de forma fiable y una lectura vacía pre-semilla quedaría congelada 300 s.
 * En producción la caché con tags e invalidación está activa.
 */
function cachePublic<T, A extends unknown[]>(
  fn: (...args: A) => Promise<T>,
  key: string[],
  options: { revalidate: number; tags: string[] },
): (...args: A) => Promise<T> {
  if (process.env.NODE_ENV === "development") return fn;
  return unstable_cache(fn, key, options);
}

// ── Tipos públicos ──────────────────────────────────────────────────────────

export type SiteSettings = {
  name: string;
  title: string;
  tagline: string;
  location: string;
  email: string;
  linkedin: string;
  github: string;
  availability: string;
  aboutHeading: string;
  aboutParagraphs: string[];
};

export type PublicProject = {
  id: number;
  slug: string;
  title: string;
  category: string;
  year: string;
  summary: string;
  outcome: string;
  problem: string;
  features: string[];
  demoUrl: string;
  repoUrl: string;
  developmentStatus: string;
  tags: string[];
  featured: boolean;
  sortOrder: number;
};

export type PublicExperience = {
  id: number;
  period: string;
  role: string;
  company: string;
  highlights: string[];
  responsibilities: string[];
  achievements: string[];
  skillsUsed: string[];
  sortOrder: number;
};

export type PublicEducation = {
  id: number;
  period: string;
  degree: string;
  school: string;
  note: string;
  sortOrder: number;
};

// ── Consultas públicas (con degradación elegante) ───────────────────────────

function fallbackSettings(): SiteSettings {
  return {
    ...site,
    aboutHeading: about.heading,
    aboutParagraphs: about.paragraphs,
  };
}

const settingsQuery = cachePublic(
  async (): Promise<SiteSettings | null> => {
    const db = await getDb();
    const row = (await db.select().from(t.settings).where(eq(t.settings.id, 1)).limit(1))[0];
    if (!row) return null; // fila inexistente: el fallback vive fuera del caché
    return {
      name: row.name,
      title: row.title,
      tagline: row.tagline,
      location: row.location,
      email: row.email,
      linkedin: row.linkedin,
      github: row.github,
      availability: row.availability,
      aboutHeading: row.aboutHeading,
      aboutParagraphs: [row.aboutP1, row.aboutP2, row.aboutP3].filter(Boolean),
    };
  },
  ["settings"],
  { revalidate: PUBLIC_DATA_TTL, tags: ["settings"] },
);

export const getSettings = cache(async (): Promise<SiteSettings> => {
  try {
    const row = await settingsQuery();
    return row ?? fallbackSettings();
  } catch (error) {
    if (!isUnconfiguredDatabaseError(error)) quiet(error, "getSettings");
    return fallbackSettings();
  }
});

const projectsQuery = cachePublic(async () => getProjectsFromDb(await getDb()), ["projects"], {
  revalidate: PUBLIC_DATA_TTL,
  tags: ["projects"],
});

export const getProjects = cache(async (): Promise<PublicProject[]> => {
  try {
    const rows = await projectsQuery();
    return rows; // [] también es un resultado válido (tabla vacía o caché)
  } catch (error) {
    if (isUnconfiguredDatabaseError(error)) return fallbackProjects();
    quiet(error, "getProjects");
    return []; // BD configurada pero caída: devolver vacío, no semilla
  }
});

/** Consulta de proyectos sin caché: inyectable para pruebas. */
export async function getProjectsFromDb(db: Db): Promise<PublicProject[]> {
  const now = new Date();
  const rows = await db
    .select()
    .from(t.projects)
    .where(
      and(
        eq(t.projects.status, "published"),
        isNull(t.projects.deletedAt),
        or(isNull(t.projects.publishAt), lte(t.projects.publishAt, now)),
      ),
    )
    .orderBy(asc(t.projects.sortOrder), asc(t.projects.id));

  return rows.map((row) => ({
    id: row.id,
    slug: row.slug || slugify(row.title),
    title: row.title,
    category: row.category,
    year: row.year,
    summary: row.summary,
    outcome: row.outcome,
    problem: row.problem,
    features: row.features,
    demoUrl: row.demoUrl,
    repoUrl: row.repoUrl,
    developmentStatus: row.developmentStatus,
    tags: row.tags,
    featured: row.featured,
    sortOrder: row.sortOrder,
  }));
}

/** Consulta de un proyecto individual por slug. */
export const getProjectBySlug = cache(async (slug: string): Promise<PublicProject | null> => {
  try {
    return await getProjectBySlugFromDb(await getDb(), slug);
  } catch (error) {
    if (isUnconfiguredDatabaseError(error)) return fallbackProjectBySlug(slug);
    quiet(error, `getProjectBySlug:${slug}`);
    return null;
  }
});

export async function getProjectBySlugFromDb(db: Db, slug: string): Promise<PublicProject | null> {
  const now = new Date();
  const rows = await db
    .select()
    .from(t.projects)
    .where(
      and(
        eq(t.projects.slug, slug),
        eq(t.projects.status, "published"),
        isNull(t.projects.deletedAt),
        or(isNull(t.projects.publishAt), lte(t.projects.publishAt, now)),
      ),
    )
    .limit(1);

  const row = rows[0];
  if (!row) return null;
  return {
    id: row.id,
    slug: row.slug || slugify(row.title),
    title: row.title,
    category: row.category,
    year: row.year,
    summary: row.summary,
    outcome: row.outcome,
    problem: row.problem,
    features: row.features,
    demoUrl: row.demoUrl,
    repoUrl: row.repoUrl,
    developmentStatus: row.developmentStatus,
    tags: row.tags,
    featured: row.featured,
    sortOrder: row.sortOrder,
  };
}

const experienceQuery = cachePublic(
  async () => getExperienceFromDb(await getDb()),
  ["experience"],
  { revalidate: PUBLIC_DATA_TTL, tags: ["experience"] },
);

export const getExperience = cache(async (): Promise<PublicExperience[]> => {
  try {
    return await experienceQuery();
  } catch (error) {
    if (isUnconfiguredDatabaseError(error)) return fallbackExperience();
    quiet(error, "getExperience");
    return []; // BD no disponible: devolver vacío, no semilla
  }
});

/** Consulta de experiencia sin caché: inyectable para pruebas. */
export async function getExperienceFromDb(db: Db): Promise<PublicExperience[]> {
  const rows = await db
    .select()
    .from(t.experience)
    .where(isNull(t.experience.deletedAt))
    .orderBy(asc(t.experience.sortOrder), asc(t.experience.id));

  return rows.map((row) => ({
    id: row.id,
    period: row.period,
    role: row.role,
    company: row.company,
    highlights: row.highlights,
    responsibilities: row.responsibilities ?? [],
    achievements: row.achievements ?? [],
    skillsUsed: row.skillsUsed ?? [],
    sortOrder: row.sortOrder,
  }));
}

const educationQuery = cachePublic(async () => getEducationFromDb(await getDb()), ["education"], {
  revalidate: PUBLIC_DATA_TTL,
  tags: ["education"],
});

export const getEducation = cache(async (): Promise<PublicEducation[]> => {
  try {
    return await educationQuery();
  } catch (error) {
    if (isUnconfiguredDatabaseError(error)) return fallbackEducation();
    quiet(error, "getEducation");
    return []; // BD no disponible: devolver vacío, no semilla
  }
});

/** Consulta de educación sin caché: inyectable para pruebas. */
export async function getEducationFromDb(db: Db): Promise<PublicEducation[]> {
  return db
    .select()
    .from(t.education)
    .where(isNull(t.education.deletedAt))
    .orderBy(asc(t.education.sortOrder), asc(t.education.id));
}

const certificationsQuery = cachePublic(
  async () => getCertificationsFromDb(await getDb()),
  ["certifications"],
  { revalidate: PUBLIC_DATA_TTL, tags: ["certifications"] },
);

export const getCertifications = cache(async (): Promise<string[]> => {
  try {
    const rows = await certificationsQuery();
    return rows.map((row) => row.name);
  } catch (error) {
    if (isUnconfiguredDatabaseError(error)) return fallbackCertifications();
    quiet(error, "getCertifications");
    return []; // BD no disponible: devolver vacío, no semilla
  }
});

/** Consulta de certificaciones sin caché: inyectable para pruebas. */
export async function getCertificationsFromDb(db: Db): Promise<{ name: string }[]> {
  return db
    .select()
    .from(t.certifications)
    .where(isNull(t.certifications.deletedAt))
    .orderBy(asc(t.certifications.sortOrder), asc(t.certifications.id));
}

const skillsQuery = cachePublic(async () => getSkillsFromDb(await getDb()), ["skills"], {
  revalidate: PUBLIC_DATA_TTL,
  tags: ["skills"],
});

export const getSkills = cache(
  async (): Promise<{
    software: string[];
    areas: string[];
  }> => {
    try {
      const rows = await skillsQuery();
      return {
        software: rows.filter((r) => r.kind === "software").map((r) => r.name),
        areas: rows.filter((r) => r.kind === "area").map((r) => r.name),
      };
    } catch (error) {
      if (!isUnconfiguredDatabaseError(error)) quiet(error, "getSkills");
      return seedSkills; // BD no disponible: degradación elegante (sitio no se rompe)
    }
  },
);

/** Consulta de skills sin caché: inyectable para pruebas. */
export async function getSkillsFromDb(db: Db): Promise<{ kind: string; name: string }[]> {
  return db
    .select()
    .from(t.skills)
    .where(isNull(t.skills.deletedAt))
    .orderBy(asc(t.skills.sortOrder), asc(t.skills.id));
}

const languagesQuery = cachePublic(async () => getLanguagesFromDb(await getDb()), ["languages"], {
  revalidate: PUBLIC_DATA_TTL,
  tags: ["languages"],
});

export const getLanguages = cache(async (): Promise<{ name: string; level: string }[]> => {
  try {
    const rows = await languagesQuery();
    return rows.map((row) => ({ name: row.name, level: row.level }));
  } catch (error) {
    if (isUnconfiguredDatabaseError(error)) return fallbackLanguages();
    quiet(error, "getLanguages");
    return []; // BD no disponible: devolver vacío, no semilla
  }
});

/** Consulta de idiomas sin caché: inyectable para pruebas. */
export async function getLanguagesFromDb(db: Db): Promise<{ name: string; level: string }[]> {
  return db
    .select()
    .from(t.languages)
    .where(isNull(t.languages.deletedAt))
    .orderBy(asc(t.languages.sortOrder), asc(t.languages.id));
}

const lastModifiedQuery = cachePublic(
  async (): Promise<{
    home?: Date;
    cv?: Date;
    projects?: Date;
  }> => {
    const db = await getDb();
    const settingsRow = (
      await db
        .select({ updatedAt: t.settings.updatedAt })
        .from(t.settings)
        .where(eq(t.settings.id, 1))
        .limit(1)
    )[0];
    const projectsMax = (
      await db
        .select({ value: max(t.projects.updatedAt) })
        .from(t.projects)
        .where(isNull(t.projects.deletedAt))
    )[0]?.value;
    if (!settingsRow && !projectsMax) return {};
    return {
      home: settingsRow?.updatedAt,
      cv: settingsRow?.updatedAt,
      projects: projectsMax ?? settingsRow?.updatedAt,
    };
  },
  ["content-last-modified"],
  { revalidate: PUBLIC_DATA_TTL, tags: ["settings", "projects"] },
);

/** Última modificación real por zona del sitio (undefined si la BD no responde). */
export const contentLastModified = cache(
  async (): Promise<{
    home?: Date;
    cv?: Date;
    projects?: Date;
  }> => {
    try {
      return await lastModifiedQuery();
    } catch (error) {
      quiet(error, "contentLastModified");
      return {};
    }
  },
);

// ── Consultas de administración (sin degradación) ───────────────────────────

export async function adminSessionEpoch(email: string): Promise<number | null> {
  const db = await getDb();
  const row = (
    await db
      .select({ epoch: t.users.sessionEpoch })
      .from(t.users)
      .where(eq(t.users.email, email))
      .limit(1)
  )[0];
  return row ? row.epoch : null;
}

export async function adminDashboardStats() {
  const db = await getDb();
  const [projects, experienceRows, total, read, certifications, skills] = await Promise.all([
    db.select({ value: count() }).from(t.projects).where(isNull(t.projects.deletedAt)),
    db.select({ value: count() }).from(t.experience).where(isNull(t.experience.deletedAt)),
    db.select({ value: count() }).from(t.messages),
    db.select({ value: count() }).from(t.messages).where(eq(t.messages.read, true)),
    db.select({ value: count() }).from(t.certifications).where(isNull(t.certifications.deletedAt)),
    db.select({ value: count() }).from(t.skills).where(isNull(t.skills.deletedAt)),
  ]);
  return {
    projects: projects[0]?.value ?? 0,
    experience: experienceRows[0]?.value ?? 0,
    messages: total[0]?.value ?? 0,
    unreadMessages: (total[0]?.value ?? 0) - (read[0]?.value ?? 0),
    certifications: certifications[0]?.value ?? 0,
    skills: skills[0]?.value ?? 0,
  };
}

export async function adminRecentMessages(limit = 5) {
  const db = await getDb();
  return db.select().from(t.messages).orderBy(desc(t.messages.createdAt)).limit(limit);
}

/** Escapa comodines de LIKE para que la búsqueda sea literal. */
function likeTerm(query: string): string {
  return `%${query.replace(/[\\%_]/g, "\\$&")}%`;
}

export async function adminAllMessages({ query = "" }: { query?: string } = {}) {
  const db = await getDb();
  const term = query.trim();
  const where = term
    ? or(
        ilike(t.messages.name, likeTerm(term)),
        ilike(t.messages.email, likeTerm(term)),
        ilike(t.messages.body, likeTerm(term)),
      )
    : undefined;
  return db.select().from(t.messages).where(where).orderBy(desc(t.messages.createdAt));
}

export async function adminUnreadMessageCount() {
  const db = await getDb();
  const rows = await db
    .select({ value: count() })
    .from(t.messages)
    .where(eq(t.messages.read, false));
  return rows[0]?.value ?? 0;
}

export async function adminAuditLog({
  page = 1,
  action = "",
}: {
  page?: number;
  action?: string;
} = {}) {
  const db = await getDb();
  const perPage = 25;
  const where = action ? eq(t.auditLog.action, action) : undefined;

  const total = (await db.select({ value: count() }).from(t.auditLog).where(where))[0]?.value ?? 0;
  const pageCount = Math.max(1, Math.ceil(total / perPage));
  const current = Math.min(Math.max(1, page), pageCount);

  const rows = await db
    .select()
    .from(t.auditLog)
    .where(where)
    .orderBy(desc(t.auditLog.createdAt))
    .limit(perPage)
    .offset((current - 1) * perPage);

  return { rows, total, page: current, pageCount };
}

export async function adminDistinctAuditActions(): Promise<string[]> {
  const db = await getDb();
  const rows = await db
    .selectDistinct({ action: t.auditLog.action })
    .from(t.auditLog)
    .orderBy(asc(t.auditLog.action));
  return rows.map((row) => row.action);
}

type PublishStatus = "draft" | "published" | "scheduled";

/**
 * Filtro de listado del panel. "published" significa visible ahora (no
 * programado a futuro); "scheduled" es publicado con fecha futura.
 */
function publishStatusFilter(
  status: PublishStatus | undefined,
  statusColumn: PgColumn,
  publishAtColumn: PgColumn,
): SQL | undefined {
  if (!status) return undefined;
  if (status === "scheduled") {
    return and(eq(statusColumn, "published"), gt(publishAtColumn, new Date()));
  }
  if (status === "published") {
    return and(
      eq(statusColumn, "published"),
      or(isNull(publishAtColumn), lte(publishAtColumn, new Date())),
    );
  }
  return eq(statusColumn, status);
}

export async function adminAllProjects({
  query = "",
  sort = "manual",
  status,
}: {
  query?: string;
  sort?: "manual" | "recent";
  status?: PublishStatus;
} = {}) {
  const db = await getDb();
  const term = query.trim();
  const statusFilter = publishStatusFilter(status, t.projects.status, t.projects.publishAt);
  const filters = [
    isNull(t.projects.deletedAt),
    statusFilter,
    term
      ? or(
          ilike(t.projects.title, likeTerm(term)),
          ilike(t.projects.category, likeTerm(term)),
          ilike(t.projects.summary, likeTerm(term)),
          sql`${t.projects.tags}::text ILIKE ${likeTerm(term)}`,
        )
      : undefined,
  ].filter(Boolean);
  const order =
    sort === "recent"
      ? [desc(t.projects.updatedAt), desc(t.projects.id)]
      : [asc(t.projects.sortOrder), asc(t.projects.id)];
  return db
    .select()
    .from(t.projects)
    .where(and(...filters))
    .orderBy(...order);
}

export async function adminAllExperience({ query = "" }: { query?: string } = {}) {
  const db = await getDb();
  const term = query.trim();
  const where = term
    ? and(
        isNull(t.experience.deletedAt),
        or(
          ilike(t.experience.role, likeTerm(term)),
          ilike(t.experience.company, likeTerm(term)),
          ilike(t.experience.period, likeTerm(term)),
          sql`${t.experience.highlights}::text ILIKE ${likeTerm(term)}`,
        ),
      )
    : isNull(t.experience.deletedAt);
  return db
    .select()
    .from(t.experience)
    .where(where)
    .orderBy(asc(t.experience.sortOrder), asc(t.experience.id));
}

export async function adminAllEducation({ query = "" }: { query?: string } = {}) {
  const db = await getDb();
  const term = query.trim();
  const where = term
    ? and(
        isNull(t.education.deletedAt),
        or(
          ilike(t.education.degree, likeTerm(term)),
          ilike(t.education.school, likeTerm(term)),
          ilike(t.education.note, likeTerm(term)),
          ilike(t.education.period, likeTerm(term)),
        ),
      )
    : isNull(t.education.deletedAt);
  return db
    .select()
    .from(t.education)
    .where(where)
    .orderBy(asc(t.education.sortOrder), asc(t.education.id));
}

export async function adminAllCertifications() {
  const db = await getDb();
  return db
    .select()
    .from(t.certifications)
    .where(isNull(t.certifications.deletedAt))
    .orderBy(asc(t.certifications.sortOrder), asc(t.certifications.id));
}

export async function adminAllSkills() {
  const db = await getDb();
  return db
    .select()
    .from(t.skills)
    .where(isNull(t.skills.deletedAt))
    .orderBy(asc(t.skills.sortOrder), asc(t.skills.id));
}

export async function adminAllLanguages() {
  const db = await getDb();
  return db
    .select()
    .from(t.languages)
    .where(isNull(t.languages.deletedAt))
    .orderBy(asc(t.languages.sortOrder), asc(t.languages.id));
}

export async function adminGetSettings() {
  const db = await getDb();
  return (await db.select().from(t.settings).where(eq(t.settings.id, 1)).limit(1))[0];
}

// ── Cursos, lecciones y plantillas (administración) ─────────────────────────

export type CourseRow = typeof t.courses.$inferSelect;
export type LessonRow = typeof t.lessons.$inferSelect;
export type TemplateRow = typeof t.templates.$inferSelect;

export async function adminAllCourses({
  query = "",
  status,
}: {
  query?: string;
  status?: PublishStatus;
} = {}): Promise<CourseRow[]> {
  const db = await getDb();
  const term = query.trim();
  const statusFilter = publishStatusFilter(status, t.courses.status, t.courses.publishAt);
  const filters = [
    isNull(t.courses.deletedAt),
    statusFilter,
    term
      ? or(
          ilike(t.courses.title, likeTerm(term)),
          ilike(t.courses.slug, likeTerm(term)),
          ilike(t.courses.summary, likeTerm(term)),
        )
      : undefined,
  ].filter(Boolean);
  return db
    .select()
    .from(t.courses)
    .where(and(...filters))
    .orderBy(asc(t.courses.sortOrder), asc(t.courses.id));
}

export async function adminGetCourse(id: number): Promise<CourseRow | undefined> {
  const db = await getDb();
  return (
    await db
      .select()
      .from(t.courses)
      .where(and(eq(t.courses.id, id), isNull(t.courses.deletedAt)))
      .limit(1)
  )[0];
}

export async function adminCourseLessons(courseId: number): Promise<LessonRow[]> {
  const db = await getDb();
  return db
    .select()
    .from(t.lessons)
    .where(and(eq(t.lessons.courseId, courseId), isNull(t.lessons.deletedAt)))
    .orderBy(asc(t.lessons.sortOrder), asc(t.lessons.id));
}

export async function adminAllTemplates({
  query = "",
  status,
}: {
  query?: string;
  status?: PublishStatus;
} = {}): Promise<TemplateRow[]> {
  const db = await getDb();
  const term = query.trim();
  const statusFilter = publishStatusFilter(status, t.templates.status, t.templates.publishAt);
  const filters = [
    isNull(t.templates.deletedAt),
    statusFilter,
    term
      ? or(
          ilike(t.templates.title, likeTerm(term)),
          ilike(t.templates.slug, likeTerm(term)),
          ilike(t.templates.descriptionMd, likeTerm(term)),
        )
      : undefined,
  ].filter(Boolean);
  return db
    .select()
    .from(t.templates)
    .where(and(...filters))
    .orderBy(asc(t.templates.sortOrder), asc(t.templates.id));
}

export async function adminDraftCounts() {
  const db = await getDb();
  const [projects, courses, templates] = await Promise.all([
    db
      .select({ value: count() })
      .from(t.projects)
      .where(and(eq(t.projects.status, "draft"), isNull(t.projects.deletedAt))),
    db
      .select({ value: count() })
      .from(t.courses)
      .where(and(eq(t.courses.status, "draft"), isNull(t.courses.deletedAt))),
    db
      .select({ value: count() })
      .from(t.templates)
      .where(and(eq(t.templates.status, "draft"), isNull(t.templates.deletedAt))),
  ]);
  return {
    projects: projects[0]?.value ?? 0,
    courses: courses[0]?.value ?? 0,
    templates: templates[0]?.value ?? 0,
  };
}

export type GlobalSearchHit = {
  entity: string;
  title: string;
  detail: string;
  href: string;
};

/** Búsqueda global del panel: devuelve hasta 5 coincidencias por sección. */
export async function adminGlobalSearch(query: string): Promise<GlobalSearchHit[]> {
  const term = query.trim();
  if (!term) return [];
  const db = await getDb();
  const like = likeTerm(term);

  const [projects, courses, templates, experience, education, messages] = await Promise.all([
    db
      .select()
      .from(t.projects)
      .where(
        and(
          isNull(t.projects.deletedAt),
          or(
            ilike(t.projects.title, like),
            ilike(t.projects.category, like),
            ilike(t.projects.summary, like),
            sql`${t.projects.tags}::text ILIKE ${like}`,
          ),
        ),
      )
      .orderBy(desc(t.projects.updatedAt))
      .limit(5),
    db
      .select()
      .from(t.courses)
      .where(
        and(
          isNull(t.courses.deletedAt),
          or(
            ilike(t.courses.title, like),
            ilike(t.courses.slug, like),
            ilike(t.courses.summary, like),
          ),
        ),
      )
      .orderBy(asc(t.courses.sortOrder))
      .limit(5),
    db
      .select()
      .from(t.templates)
      .where(
        and(
          isNull(t.templates.deletedAt),
          or(
            ilike(t.templates.title, like),
            ilike(t.templates.slug, like),
            ilike(t.templates.descriptionMd, like),
          ),
        ),
      )
      .orderBy(asc(t.templates.sortOrder))
      .limit(5),
    db
      .select()
      .from(t.experience)
      .where(
        and(
          isNull(t.experience.deletedAt),
          or(
            ilike(t.experience.role, like),
            ilike(t.experience.company, like),
            sql`${t.experience.highlights}::text ILIKE ${like}`,
          ),
        ),
      )
      .orderBy(asc(t.experience.sortOrder))
      .limit(5),
    db
      .select()
      .from(t.education)
      .where(
        and(
          isNull(t.education.deletedAt),
          or(
            ilike(t.education.degree, like),
            ilike(t.education.school, like),
            ilike(t.education.note, like),
          ),
        ),
      )
      .orderBy(asc(t.education.sortOrder))
      .limit(5),
    db
      .select()
      .from(t.messages)
      .where(
        or(
          ilike(t.messages.name, like),
          ilike(t.messages.email, like),
          ilike(t.messages.body, like),
        ),
      )
      .orderBy(desc(t.messages.createdAt))
      .limit(5),
  ]);

  return [
    ...projects.map((row) => ({
      entity: "Proyecto",
      title: row.title,
      detail: `${row.category} · ${row.year}`,
      href: `/admin/proyectos?q=${encodeURIComponent(row.title)}`,
    })),
    ...courses.map((row) => ({
      entity: "Curso",
      title: row.title,
      detail: `${row.slug} · ${row.status === "published" ? "publicado" : "borrador"}`,
      href: `/admin/cursos?q=${encodeURIComponent(row.slug)}`,
    })),
    ...templates.map((row) => ({
      entity: "Plantilla",
      title: row.title,
      detail: `${row.slug} · ${row.status === "published" ? "publicada" : "borrador"}`,
      href: `/admin/plantillas?q=${encodeURIComponent(row.slug)}`,
    })),
    ...experience.map((row) => ({
      entity: "Experiencia",
      title: row.role,
      detail: `${row.company} · ${row.period}`,
      href: `/admin/experiencia?q=${encodeURIComponent(row.role)}`,
    })),
    ...education.map((row) => ({
      entity: "Formación",
      title: row.degree,
      detail: `${row.school} · ${row.period}`,
      href: `/admin/educacion?q=${encodeURIComponent(row.degree)}`,
    })),
    ...messages.map((row) => ({
      entity: "Mensaje",
      title: row.name,
      detail: row.email,
      href: `/admin/mensajes?q=${encodeURIComponent(row.email)}`,
    })),
  ];
}

export type ContentVersion = {
  id: number;
  userEmail: string;
  action: string;
  entity: string;
  detail: string;
  event: string;
  createdAt: Date;
  before: VersionRecord | null;
  after: VersionRecord | null;
};

/** Versiones de contenido derivadas de `audit_log` (las más recientes primero). */
export async function adminContentHistory({
  entity,
  targetId,
  limit = 40,
}: {
  entity?: string;
  targetId?: number;
  limit?: number;
} = {}): Promise<ContentVersion[]> {
  const db = await getDb();
  const where = entity ? eq(t.auditLog.entity, entity) : sql`${t.auditLog.event} LIKE 'content.%'`;
  const rows = await db
    .select()
    .from(t.auditLog)
    .where(where)
    .orderBy(desc(t.auditLog.createdAt))
    .limit(targetId ? 200 : limit);
  const versions: ContentVersion[] = rows.map((row) => ({
    id: row.id,
    userEmail: row.userEmail,
    action: row.action,
    entity: row.entity,
    detail: row.detail,
    event: row.event,
    createdAt: row.createdAt,
    ...parseVersionDiff(row.diff),
  }));
  if (!targetId) return versions;
  return versions.filter((version) => Number(version.before?.id) === targetId).slice(0, limit);
}

export async function adminContentVersion(id: number): Promise<ContentVersion | null> {
  const db = await getDb();
  const row = (await db.select().from(t.auditLog).where(eq(t.auditLog.id, id)).limit(1))[0];
  if (!row) return null;
  return {
    id: row.id,
    userEmail: row.userEmail,
    action: row.action,
    entity: row.entity,
    detail: row.detail,
    event: row.event,
    createdAt: row.createdAt,
    ...parseVersionDiff(row.diff),
  };
}

// ── Cursos: lecturas públicas (catálogo) ─────────────────────────────────────
const publishedCoursesQuery = cachePublic(
  async () => {
    const db = await getDb();
    const now = new Date();
    return db
      .select()
      .from(t.courses)
      .where(
        and(
          eq(t.courses.status, "published"),
          isNull(t.courses.deletedAt),
          or(isNull(t.courses.publishAt), lte(t.courses.publishAt, now)),
        ),
      )
      .orderBy(asc(t.courses.sortOrder), asc(t.courses.id));
  },
  ["published-courses"],
  { revalidate: PUBLIC_DATA_TTL, tags: ["courses"] },
);

export const getPublishedCourses = cache(async (): Promise<CourseRow[]> => {
  try {
    return await publishedCoursesQuery();
  } catch (error) {
    if (isUnconfiguredDatabaseError(error)) return fallbackPublishedCourses();
    quiet(error, "getPublishedCourses");
    return []; // BD no disponible: catálogo vacío, el sitio no se rompe
  }
});

// Los argumentos de la función forman parte de la clave del caché (slug).
const courseBySlugQuery = cachePublic(
  async (slug: string): Promise<CourseRow | undefined> => {
    const db = await getDb();
    const now = new Date();
    return (
      await db
        .select()
        .from(t.courses)
        .where(
          and(
            eq(t.courses.status, "published"),
            eq(t.courses.slug, slug),
            isNull(t.courses.deletedAt),
            or(isNull(t.courses.publishAt), lte(t.courses.publishAt, now)),
          ),
        )
        .limit(1)
    )[0];
  },
  ["course-by-slug"],
  { revalidate: PUBLIC_DATA_TTL, tags: ["courses"] },
);

export const getCourseBySlug = cache(async (slug: string): Promise<CourseRow | undefined> => {
  try {
    return await courseBySlugQuery(slug);
  } catch (error) {
    if (isUnconfiguredDatabaseError(error)) return fallbackCourseBySlug(slug);
    quiet(error, "getCourseBySlug");
    return undefined; // BD no disponible: curso no encontrado, el sitio no se rompe
  }
});

// ── Plantillas públicas y productos comprables ─────────────────────────────

const publishedTemplatesQuery = cachePublic(
  async () => {
    const db = await getDb();
    const now = new Date();
    return db
      .select()
      .from(t.templates)
      .where(
        and(
          eq(t.templates.status, "published"),
          isNull(t.templates.deletedAt),
          or(isNull(t.templates.publishAt), lte(t.templates.publishAt, now)),
        ),
      )
      .orderBy(asc(t.templates.sortOrder), asc(t.templates.id));
  },
  ["published-templates"],
  { revalidate: PUBLIC_DATA_TTL, tags: ["courses"] },
);

export const getPublishedTemplates = cache(async (): Promise<TemplateRow[]> => {
  try {
    return await publishedTemplatesQuery();
  } catch (error) {
    if (isUnconfiguredDatabaseError(error)) return fallbackPublishedTemplates();
    quiet(error, "getPublishedTemplates");
    return [];
  }
});

/** Filas visibles para cobrar: el checkout nunca confía en el navegador. */
export async function getPurchasableCourses(ids: number[]): Promise<CourseRow[]> {
  if (ids.length === 0) return [];
  const db = await getDb();
  const now = new Date();
  return db
    .select()
    .from(t.courses)
    .where(
      and(
        inArray(t.courses.id, ids),
        eq(t.courses.status, "published"),
        isNull(t.courses.deletedAt),
        or(isNull(t.courses.publishAt), lte(t.courses.publishAt, now)),
      ),
    );
}

export async function getPurchasableTemplates(ids: number[]): Promise<TemplateRow[]> {
  if (ids.length === 0) return [];
  const db = await getDb();
  const now = new Date();
  return db
    .select()
    .from(t.templates)
    .where(
      and(
        inArray(t.templates.id, ids),
        eq(t.templates.status, "published"),
        isNull(t.templates.deletedAt),
        or(isNull(t.templates.publishAt), lte(t.templates.publishAt, now)),
      ),
    );
}

// ── Compras ────────────────────────────────────────────────────────────────

export type PurchaseRow = typeof t.purchases.$inferSelect;
export type PurchaseItemRow = typeof t.purchaseItems.$inferSelect;

/** Compra + productos para la página de gracias, buscada por token público. */
export async function getPurchaseByPublicToken(
  token: string,
): Promise<{ purchase: PurchaseRow; items: PurchaseItemRow[] } | null> {
  const clean = token.trim();
  if (clean.length < 20 || clean.length > 120) return null;
  const db = await getDb();
  const [purchase] = await db
    .select()
    .from(t.purchases)
    .where(eq(t.purchases.publicTokenHash, hashPurchaseToken(clean)))
    .limit(1);
  if (!purchase) return null;
  const items = await db
    .select()
    .from(t.purchaseItems)
    .where(eq(t.purchaseItems.purchaseId, purchase.id))
    .orderBy(asc(t.purchaseItems.id));
  return { purchase, items };
}

export type PurchaseWithItems = PurchaseRow & { items: PurchaseItemRow[] };

export async function adminAllPurchases({
  status,
  query = "",
}: {
  status?: PurchaseStatus;
  query?: string;
} = {}): Promise<PurchaseWithItems[]> {
  const db = await getDb();
  const term = query.trim();
  const filters = [
    status ? eq(t.purchases.status, status) : undefined,
    term
      ? or(
          ilike(t.purchases.buyerName, likeTerm(term)),
          ilike(t.purchases.buyerEmail, likeTerm(term)),
        )
      : undefined,
  ].filter(Boolean);
  const rows = await db
    .select()
    .from(t.purchases)
    .where(filters.length > 0 ? and(...filters) : undefined)
    .orderBy(desc(t.purchases.createdAt), desc(t.purchases.id))
    .limit(200);
  if (rows.length === 0) return [];
  const items = await db
    .select()
    .from(t.purchaseItems)
    .where(
      inArray(
        t.purchaseItems.purchaseId,
        rows.map((row) => row.id),
      ),
    )
    .orderBy(asc(t.purchaseItems.id));
  return rows.map((row) => ({
    ...row,
    items: items.filter((item) => item.purchaseId === row.id),
  }));
}

export async function adminGetPurchase(id: number): Promise<PurchaseRow | undefined> {
  const db = await getDb();
  return (await db.select().from(t.purchases).where(eq(t.purchases.id, id)).limit(1))[0];
}

export async function adminPurchaseStats() {
  const db = await getDb();
  const monthStart = new Date();
  monthStart.setUTCDate(1);
  monthStart.setUTCHours(0, 0, 0, 0);
  const [approved, pending, revenue, monthRevenue] = await Promise.all([
    db.select({ value: count() }).from(t.purchases).where(eq(t.purchases.status, "approved")),
    db.select({ value: count() }).from(t.purchases).where(eq(t.purchases.status, "pending")),
    db
      .select({ value: sql<number>`coalesce(sum(${t.purchases.amountClp}), 0)::int` })
      .from(t.purchases)
      .where(eq(t.purchases.status, "approved")),
    db
      .select({ value: sql<number>`coalesce(sum(${t.purchases.amountClp}), 0)::int` })
      .from(t.purchases)
      .where(and(eq(t.purchases.status, "approved"), gte(t.purchases.createdAt, monthStart))),
  ]);
  return {
    approved: approved[0]?.value ?? 0,
    pending: pending[0]?.value ?? 0,
    revenueClp: revenue[0]?.value ?? 0,
    monthRevenueClp: monthRevenue[0]?.value ?? 0,
  };
}

// ── Papelera (borrado suave) ────────────────────────────────────────────────

export type TrashEntry = {
  table: TrashTable;
  id: number;
  title: string;
  detail: string;
  deletedAt: Date;
};

const deletedDate = (value: Date | null): Date => value ?? new Date(0);

/** Elementos en la papelera, del borrado más reciente al más antiguo. */
export async function adminTrash(): Promise<TrashEntry[]> {
  const db = await getDb();
  const [
    projects,
    courses,
    templates,
    experienceRows,
    educationRows,
    certificationsRows,
    skillsRows,
    languagesRows,
  ] = await Promise.all([
    db.select().from(t.projects).where(isNotNull(t.projects.deletedAt)),
    db.select().from(t.courses).where(isNotNull(t.courses.deletedAt)),
    db.select().from(t.templates).where(isNotNull(t.templates.deletedAt)),
    db.select().from(t.experience).where(isNotNull(t.experience.deletedAt)),
    db.select().from(t.education).where(isNotNull(t.education.deletedAt)),
    db.select().from(t.certifications).where(isNotNull(t.certifications.deletedAt)),
    db.select().from(t.skills).where(isNotNull(t.skills.deletedAt)),
    db.select().from(t.languages).where(isNotNull(t.languages.deletedAt)),
  ]);

  const entries: TrashEntry[] = [
    ...projects.map((row) => ({
      table: "project" as const,
      id: row.id,
      title: row.title,
      detail: `${row.category} · ${row.year}`,
      deletedAt: deletedDate(row.deletedAt),
    })),
    ...courses.map((row) => ({
      table: "course" as const,
      id: row.id,
      title: row.title,
      detail: row.slug,
      deletedAt: deletedDate(row.deletedAt),
    })),
    ...templates.map((row) => ({
      table: "template" as const,
      id: row.id,
      title: row.title,
      detail: row.slug,
      deletedAt: deletedDate(row.deletedAt),
    })),
    ...experienceRows.map((row) => ({
      table: "experience" as const,
      id: row.id,
      title: row.role,
      detail: row.company,
      deletedAt: deletedDate(row.deletedAt),
    })),
    ...educationRows.map((row) => ({
      table: "education" as const,
      id: row.id,
      title: row.degree,
      detail: row.school,
      deletedAt: deletedDate(row.deletedAt),
    })),
    ...certificationsRows.map((row) => ({
      table: "certification" as const,
      id: row.id,
      title: row.name,
      detail: "",
      deletedAt: deletedDate(row.deletedAt),
    })),
    ...skillsRows.map((row) => ({
      table: "skill" as const,
      id: row.id,
      title: row.name,
      detail: row.kind === "area" ? "Área" : "Software",
      deletedAt: deletedDate(row.deletedAt),
    })),
    ...languagesRows.map((row) => ({
      table: "language" as const,
      id: row.id,
      title: row.name,
      detail: row.level,
      deletedAt: deletedDate(row.deletedAt),
    })),
  ];

  return entries.sort((a, b) => b.deletedAt.getTime() - a.deletedAt.getTime());
}

export async function adminTrashCount(): Promise<number> {
  const db = await getDb();
  const rows = await Promise.all([
    db.select({ value: count() }).from(t.projects).where(isNotNull(t.projects.deletedAt)),
    db.select({ value: count() }).from(t.courses).where(isNotNull(t.courses.deletedAt)),
    db.select({ value: count() }).from(t.templates).where(isNotNull(t.templates.deletedAt)),
    db.select({ value: count() }).from(t.experience).where(isNotNull(t.experience.deletedAt)),
    db.select({ value: count() }).from(t.education).where(isNotNull(t.education.deletedAt)),
    db
      .select({ value: count() })
      .from(t.certifications)
      .where(isNotNull(t.certifications.deletedAt)),
    db.select({ value: count() }).from(t.skills).where(isNotNull(t.skills.deletedAt)),
    db.select({ value: count() }).from(t.languages).where(isNotNull(t.languages.deletedAt)),
  ]);
  return rows.reduce((total, row) => total + (row[0]?.value ?? 0), 0);
}

// ── Mejora IA (sugerencias editoriales) ──────────────────────────────────────

export async function adminPendingSuggestionCount(): Promise<number> {
  const db = await getDb();
  return countPendingSuggestions(db);
}

export async function adminListSuggestions(
  status: "pending" | "applied" | "rejected" | "stale" = "pending",
  limit = 50,
) {
  const db = await getDb();
  return listSuggestions(db, { status, limit });
}
