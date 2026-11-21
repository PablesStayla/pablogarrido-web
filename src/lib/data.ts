import { and, asc, count, desc, eq, gte, ilike, lt, max, or } from "drizzle-orm";
import { unstable_cache } from "next/cache";
import { cache } from "react";
import { type Db, getDb } from "@/db";
import * as t from "@/db/schema";
import {
  type AdminSearchItem,
  buildCourseSearchItem,
  buildMessageSearchItem,
  buildProjectSearchItem,
} from "@/lib/admin-search";
import { countPendingSuggestions, listSuggestions } from "@/lib/ai-suggestions";
import {
  buildAuditLikePattern,
  CRITICAL_AUDIT_ACTION,
  CRITICAL_AUDIT_WINDOW_MS,
  resolveAuditDateBounds,
  summarizeCriticalAuditEvents,
} from "@/lib/audit-search";
import { about, skills as seedSkills, site } from "@/lib/content";
import { quiet } from "@/lib/log";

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
  title: string;
  category: string;
  year: string;
  summary: string;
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
    quiet(error, "getSettings");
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
    quiet(error, "getProjects");
    return []; // BD no disponible: devolver vacío, no semilla
  }
});

/** Consulta de proyectos sin caché: inyectable para pruebas. */
export async function getProjectsFromDb(db: Db): Promise<PublicProject[]> {
  return db.select().from(t.projects).orderBy(asc(t.projects.sortOrder), asc(t.projects.id));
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
    quiet(error, "getExperience");
    return []; // BD no disponible: devolver vacío, no semilla
  }
});

/** Consulta de experiencia sin caché: inyectable para pruebas. */
export async function getExperienceFromDb(db: Db): Promise<PublicExperience[]> {
  return db.select().from(t.experience).orderBy(asc(t.experience.sortOrder), asc(t.experience.id));
}

const educationQuery = cachePublic(async () => getEducationFromDb(await getDb()), ["education"], {
  revalidate: PUBLIC_DATA_TTL,
  tags: ["education"],
});

export const getEducation = cache(async (): Promise<PublicEducation[]> => {
  try {
    return await educationQuery();
  } catch (error) {
    quiet(error, "getEducation");
    return []; // BD no disponible: devolver vacío, no semilla
  }
});

/** Consulta de educación sin caché: inyectable para pruebas. */
export async function getEducationFromDb(db: Db): Promise<PublicEducation[]> {
  return db.select().from(t.education).orderBy(asc(t.education.sortOrder), asc(t.education.id));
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
    quiet(error, "getCertifications");
    return []; // BD no disponible: devolver vacío, no semilla
  }
});

/** Consulta de certificaciones sin caché: inyectable para pruebas. */
export async function getCertificationsFromDb(db: Db): Promise<{ name: string }[]> {
  return db
    .select()
    .from(t.certifications)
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
      quiet(error, "getSkills");
      return seedSkills; // BD no disponible: degradación elegante (sitio no se rompe)
    }
  },
);

/** Consulta de skills sin caché: inyectable para pruebas. */
export async function getSkillsFromDb(db: Db): Promise<{ kind: string; name: string }[]> {
  return db.select().from(t.skills).orderBy(asc(t.skills.sortOrder), asc(t.skills.id));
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
    quiet(error, "getLanguages");
    return []; // BD no disponible: devolver vacío, no semilla
  }
});

/** Consulta de idiomas sin caché: inyectable para pruebas. */
export async function getLanguagesFromDb(db: Db): Promise<{ name: string; level: string }[]> {
  return db.select().from(t.languages).orderBy(asc(t.languages.sortOrder), asc(t.languages.id));
}

function parseDbDate(value: unknown): Date | undefined {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? undefined : value;
  }
  if (typeof value === "string" && value.trim().length > 0) {
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? undefined : parsed;
  }
  return undefined;
}

/** Fecha de última modificación del portafolio de proyectos desde la BD (inyectable para pruebas). */
export async function getProjectsLastUpdatedFromDb(db: Db): Promise<Date | undefined> {
  const [rawProjectsMax, settingsRow] = await Promise.all([
    db.select({ value: max(t.projects.updatedAt) }).from(t.projects),
    db
      .select({ updatedAt: t.settings.updatedAt })
      .from(t.settings)
      .where(eq(t.settings.id, 1))
      .limit(1),
  ]);
  const projectsMax = parseDbDate(rawProjectsMax[0]?.value);
  if (projectsMax) return projectsMax;
  return parseDbDate(settingsRow[0]?.updatedAt);
}

const lastModifiedQuery = cachePublic(
  async (): Promise<{
    home?: Date;
    cv?: Date;
    projects?: Date;
  }> => {
    const db = await getDb();
    const [settingsRows, projectsMaxRows] = await Promise.all([
      db
        .select({ updatedAt: t.settings.updatedAt })
        .from(t.settings)
        .where(eq(t.settings.id, 1))
        .limit(1),
      db.select({ value: max(t.projects.updatedAt) }).from(t.projects),
    ]);
    const settingsUpdated = parseDbDate(settingsRows[0]?.updatedAt);
    const projectsMax = parseDbDate(projectsMaxRows[0]?.value);
    if (!settingsUpdated && !projectsMax) return {};
    return {
      home: settingsUpdated,
      cv: settingsUpdated,
      projects: projectsMax ?? settingsUpdated,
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
      const result = await lastModifiedQuery();
      return {
        home: parseDbDate(result.home),
        cv: parseDbDate(result.cv),
        projects: parseDbDate(result.projects),
      };
    } catch (error) {
      quiet(error, "contentLastModified");
      return {};
    }
  },
);

/** Última actualización del portafolio de proyectos desde la BD (`undefined` si no hay registro o falla). */
export const getProjectsLastUpdated = cache(async (): Promise<Date | undefined> => {
  const { projects } = await contentLastModified();
  return projects;
});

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
    db.select({ value: count() }).from(t.projects),
    db.select({ value: count() }).from(t.experience),
    db.select({ value: count() }).from(t.messages),
    db.select({ value: count() }).from(t.messages).where(eq(t.messages.read, true)),
    db.select({ value: count() }).from(t.certifications),
    db.select({ value: count() }).from(t.skills),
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

export async function adminDashboardSearchItems(): Promise<AdminSearchItem[]> {
  const [projectsRows, messagesRows, coursesRows] = await Promise.all([
    adminAllProjects(),
    adminAllMessages(),
    adminAllCourses(),
  ]);
  return [
    ...projectsRows.map((project) => buildProjectSearchItem(project)),
    ...messagesRows.map((message) => buildMessageSearchItem(message)),
    ...coursesRows.map((course) => buildCourseSearchItem(course)),
  ];
}

export async function adminAllMessages() {
  const db = await getDb();
  return db.select().from(t.messages).orderBy(desc(t.messages.createdAt));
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
  query = "",
  from = "",
  to = "",
}: {
  page?: number;
  action?: string;
  query?: string;
  from?: string;
  to?: string;
} = {}) {
  const db = await getDb();
  const perPage = 25;
  const pattern = buildAuditLikePattern(query);
  const { start, endExclusive } = resolveAuditDateBounds(from, to);
  const conditions = [
    action ? eq(t.auditLog.action, action) : undefined,
    pattern
      ? or(ilike(t.auditLog.userEmail, pattern), ilike(t.auditLog.entity, pattern))
      : undefined,
    start ? gte(t.auditLog.createdAt, start) : undefined,
    endExclusive ? lt(t.auditLog.createdAt, endExclusive) : undefined,
  ].filter((condition): condition is NonNullable<typeof condition> => Boolean(condition));

  const where =
    conditions.length === 0
      ? undefined
      : conditions.length === 1
        ? conditions[0]
        : and(...conditions);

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
  return [...new Set(rows.map((row) => row.action))];
}

/**
 * Resume los eventos de auditoría críticos (acciones destructivas como borrado
 * de cursos, plantillas, lecciones o proyectos) en las últimas 24 horas.
 */
export async function adminCriticalAuditSummary(
  now: Date = new Date(),
  windowMs: number = CRITICAL_AUDIT_WINDOW_MS,
) {
  const db = await getDb();
  const cutoff = new Date(now.getTime() - windowMs);
  const rows = await db
    .select()
    .from(t.auditLog)
    .where(and(eq(t.auditLog.action, CRITICAL_AUDIT_ACTION), gte(t.auditLog.createdAt, cutoff)))
    .orderBy(desc(t.auditLog.createdAt));
  return summarizeCriticalAuditEvents(rows, now, windowMs);
}

export async function adminAllProjects() {
  const db = await getDb();
  return db.select().from(t.projects).orderBy(asc(t.projects.sortOrder), asc(t.projects.id));
}

export async function adminAllExperience() {
  const db = await getDb();
  return db.select().from(t.experience).orderBy(asc(t.experience.sortOrder), asc(t.experience.id));
}

export async function adminAllEducation() {
  const db = await getDb();
  return db.select().from(t.education).orderBy(asc(t.education.sortOrder), asc(t.education.id));
}

export async function adminAllCertifications() {
  const db = await getDb();
  return db
    .select()
    .from(t.certifications)
    .orderBy(asc(t.certifications.sortOrder), asc(t.certifications.id));
}

export async function adminAllSkills() {
  const db = await getDb();
  return db.select().from(t.skills).orderBy(asc(t.skills.sortOrder), asc(t.skills.id));
}

export async function adminAllLanguages() {
  const db = await getDb();
  return db.select().from(t.languages).orderBy(asc(t.languages.sortOrder), asc(t.languages.id));
}

export async function adminGetSettings() {
  const db = await getDb();
  return (await db.select().from(t.settings).where(eq(t.settings.id, 1)).limit(1))[0];
}

// ── Cursos, lecciones y plantillas (administración) ─────────────────────────

export type CourseRow = typeof t.courses.$inferSelect;
export type LessonRow = typeof t.lessons.$inferSelect;
export type TemplateRow = typeof t.templates.$inferSelect;

export async function adminAllCourses(): Promise<CourseRow[]> {
  const db = await getDb();
  return db.select().from(t.courses).orderBy(asc(t.courses.sortOrder), asc(t.courses.id));
}

export async function adminGetCourse(id: number): Promise<CourseRow | undefined> {
  const db = await getDb();
  const rows = await db.select().from(t.courses).where(eq(t.courses.id, id)).limit(20);
  return rows.find((course) => course.id === id);
}

export async function adminCourseLessons(courseId: number): Promise<LessonRow[]> {
  const db = await getDb();
  return db
    .select()
    .from(t.lessons)
    .where(eq(t.lessons.courseId, courseId))
    .orderBy(asc(t.lessons.sortOrder), asc(t.lessons.id));
}

export async function adminAllTemplates(): Promise<TemplateRow[]> {
  const db = await getDb();
  return db.select().from(t.templates).orderBy(asc(t.templates.sortOrder), asc(t.templates.id));
}

// ── Cursos: lecturas públicas (catálogo) ─────────────────────────────────────

const publishedCoursesQuery = cachePublic(
  async () => {
    const db = await getDb();
    const rows = await db
      .select()
      .from(t.courses)
      .where(eq(t.courses.status, "published"))
      .orderBy(asc(t.courses.sortOrder), asc(t.courses.id));
    return rows.filter((course) => course.status === "published");
  },
  ["published-courses"],
  { revalidate: PUBLIC_DATA_TTL, tags: ["courses"] },
);

export const getPublishedCourses = cache(async (): Promise<CourseRow[]> => {
  try {
    return await publishedCoursesQuery();
  } catch (error) {
    quiet(error, "getPublishedCourses");
    return []; // BD no disponible: catálogo vacío, el sitio no se rompe
  }
});

// Los argumentos de la función forman parte de la clave del caché (slug).
const courseBySlugQuery = cachePublic(
  async (slug: string): Promise<CourseRow | undefined> => {
    const db = await getDb();
    const rows = await db
      .select()
      .from(t.courses)
      .where(and(eq(t.courses.status, "published"), eq(t.courses.slug, slug)))
      .limit(10);
    return rows.find((course) => course.status === "published" && course.slug === slug);
  },
  ["course-by-slug"],
  { revalidate: PUBLIC_DATA_TTL, tags: ["courses"] },
);

export const getCourseBySlug = cache(async (slug: string): Promise<CourseRow | undefined> => {
  try {
    return await courseBySlugQuery(slug);
  } catch (error) {
    quiet(error, "getCourseBySlug");
    return undefined; // BD no disponible: curso no encontrado, el sitio no se rompe
  }
});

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
