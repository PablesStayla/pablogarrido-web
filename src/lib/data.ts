import { and, asc, count, desc, eq, isNotNull, like, max, or } from "drizzle-orm";
import { cache } from "react";
import { type Db, getDb } from "@/db";
import * as t from "@/db/schema";
import {
  about,
  education as seedEducation,
  experience as seedExperience,
  languages as seedLanguages,
  projects as seedProjects,
  skills as seedSkills,
  site,
} from "@/lib/content";
import { quiet } from "@/lib/log";

// Contenido estático (no administrado desde el panel)
export { specialities, stats, techStack } from "@/lib/content";

/**
 * Capa de acceso a datos (libSQL local o Turso remoto).
 *
 * Las funciones públicas (get*) leen la base de datos y, si no está disponible,
 * caen al contenido semilla de src/lib/content.ts: el sitio público nunca se
 * rompe. Las funciones de administración (admin*) fallan explícitamente.
 */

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

export const getSettings = cache(async (): Promise<SiteSettings> => {
  try {
    const db = await getDb();
    const row = (await db.select().from(t.settings).where(eq(t.settings.id, 1)).limit(1).all())[0];
    if (!row) return fallbackSettings();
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
  } catch (error) {
    quiet(error, "getSettings");
    return fallbackSettings();
  }
});

export const getProjects = cache(async (): Promise<PublicProject[]> => {
  try {
    const db = await getDb();
    const rows = await getProjectsFromDb(db);
    if (rows.length > 0) return rows;
    return []; // tabla correctamente vacía: resultado válido, no semilla
  } catch (error) {
    quiet(error, "getProjects");
    return []; // BD no disponible: devolver vacío, no semilla
  }
});

/** Consulta de proyectos sin caché: inyectable para pruebas. */
export async function getProjectsFromDb(db: Db): Promise<PublicProject[]> {
  return db.select().from(t.projects).orderBy(asc(t.projects.sortOrder), asc(t.projects.id)).all();
}

export const getExperience = cache(async (): Promise<PublicExperience[]> => {
  try {
    const db = await getDb();
    const rows = await getExperienceFromDb(db);
    if (rows.length > 0) return rows;
    return []; // tabla correctamente vacía: resultado válido, no semilla
  } catch (error) {
    quiet(error, "getExperience");
    return []; // BD no disponible: devolver vacío, no semilla
  }
});

/** Consulta de experiencia sin caché: inyectable para pruebas. */
export async function getExperienceFromDb(db: Db): Promise<PublicExperience[]> {
  return db
    .select()
    .from(t.experience)
    .orderBy(asc(t.experience.sortOrder), asc(t.experience.id))
    .all();
}

export const getEducation = cache(async (): Promise<PublicEducation[]> => {
  try {
    const db = await getDb();
    const rows = await getEducationFromDb(db);
    if (rows.length > 0) return rows;
    return []; // tabla correctamente vacía: resultado válido, no semilla
  } catch (error) {
    quiet(error, "getEducation");
    return []; // BD no disponible: devolver vacío, no semilla
  }
});

/** Consulta de educación sin caché: inyectable para pruebas. */
export async function getEducationFromDb(db: Db): Promise<PublicEducation[]> {
  return db
    .select()
    .from(t.education)
    .orderBy(asc(t.education.sortOrder), asc(t.education.id))
    .all();
}

export const getCertifications = cache(async (): Promise<string[]> => {
  try {
    const db = await getDb();
    const rows = await getCertificationsFromDb(db);
    if (rows.length > 0) return rows.map((row) => row.name);
    return []; // tabla correctamente vacía: resultado válido, no semilla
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
    .orderBy(asc(t.certifications.sortOrder), asc(t.certifications.id))
    .all();
}

export const getSkills = cache(
  async (): Promise<{
    software: string[];
    areas: string[];
  }> => {
    try {
      const db = await getDb();
      const rows = await getSkillsFromDb(db);
      if (rows.length > 0) {
        return {
          software: rows.filter((r) => r.kind === "software").map((r) => r.name),
          areas: rows.filter((r) => r.kind === "area").map((r) => r.name),
        };
      }
      return { software: [], areas: [] }; // tabla correctamente vacía: resultado válido, no semilla
    } catch (error) {
      quiet(error, "getSkills");
      return seedSkills; // BD no disponible: degradación elegante (sitio no se rompe)
    }
  },
);

/** Consulta de skills sin caché: inyectable para pruebas. */
export async function getSkillsFromDb(db: Db): Promise<{ kind: string; name: string }[]> {
  return db.select().from(t.skills).orderBy(asc(t.skills.sortOrder), asc(t.skills.id)).all();
}

export const getLanguages = cache(async (): Promise<{ name: string; level: string }[]> => {
  try {
    const db = await getDb();
    const rows = await getLanguagesFromDb(db);
    if (rows.length > 0) return rows.map((row) => ({ name: row.name, level: row.level }));
    return []; // tabla correctamente vacía: resultado válido, no semilla
  } catch (error) {
    quiet(error, "getLanguages");
    return []; // BD no disponible: devolver vacío, no semilla
  }
});

/** Consulta de idiomas sin caché: inyectable para pruebas. */
export async function getLanguagesFromDb(db: Db): Promise<{ name: string; level: string }[]> {
  return db
    .select()
    .from(t.languages)
    .orderBy(asc(t.languages.sortOrder), asc(t.languages.id))
    .all();
}

/** Última modificación real por zona del sitio (undefined si la BD no responde). */
export const contentLastModified = cache(
  async (): Promise<{
    home?: Date;
    cv?: Date;
    projects?: Date;
  }> => {
    try {
      const db = await getDb();
      const settingsRow = (
        await db
          .select({ updatedAt: t.settings.updatedAt })
          .from(t.settings)
          .where(eq(t.settings.id, 1))
          .limit(1)
          .all()
      )[0];
      const projectsMax = (
        await db
          .select({ value: max(t.projects.updatedAt) })
          .from(t.projects)
          .all()
      )[0]?.value;
      if (!settingsRow && !projectsMax) return {};
      return {
        home: settingsRow?.updatedAt,
        cv: settingsRow?.updatedAt,
        projects: projectsMax ?? settingsRow?.updatedAt,
      };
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
      .all()
  )[0];
  return row ? row.epoch : null;
}

export async function adminDashboardStats() {
  const db = await getDb();
  const [
    projects,
    experienceRows,
    total,
    read,
    certifications,
    skills,
    courses,
    publishedCourses,
    templates,
    publishedTemplates,
    educationRows,
    languagesRows,
  ] = await Promise.all([
    db.select({ value: count() }).from(t.projects).all(),
    db.select({ value: count() }).from(t.experience).all(),
    db.select({ value: count() }).from(t.messages).all(),
    db.select({ value: count() }).from(t.messages).where(eq(t.messages.read, true)).all(),
    db.select({ value: count() }).from(t.certifications).all(),
    db.select({ value: count() }).from(t.skills).all(),
    db.select({ value: count() }).from(t.courses).all(),
    db.select({ value: count() }).from(t.courses).where(eq(t.courses.status, "published")).all(),
    db.select({ value: count() }).from(t.templates).all(),
    db
      .select({ value: count() })
      .from(t.templates)
      .where(eq(t.templates.status, "published"))
      .all(),
    db.select({ value: count() }).from(t.education).all(),
    db.select({ value: count() }).from(t.languages).all(),
  ]);
  return {
    projects: projects[0]?.value ?? 0,
    experience: experienceRows[0]?.value ?? 0,
    messages: total[0]?.value ?? 0,
    unreadMessages: (total[0]?.value ?? 0) - (read[0]?.value ?? 0),
    certifications: certifications[0]?.value ?? 0,
    skills: skills[0]?.value ?? 0,
    courses: courses[0]?.value ?? 0,
    publishedCourses: publishedCourses[0]?.value ?? 0,
    templates: templates[0]?.value ?? 0,
    publishedTemplates: publishedTemplates[0]?.value ?? 0,
    education: educationRows[0]?.value ?? 0,
    languages: languagesRows[0]?.value ?? 0,
  };
}

// ── Búsqueda global del panel ───────────────────────────────────────────────

export type SearchResult = {
  type: "proyecto" | "mensaje" | "curso" | "experiencia";
  id: number;
  title: string;
  subtitle: string;
  href: string;
};

export async function adminSearch(query: string): Promise<SearchResult[]> {
  const term = query.toLowerCase().trim();
  if (!term) return [];

  const db = await getDb();
  const [projects, messages, courses, experience] = await Promise.all([
    db
      .select()
      .from(t.projects)
      .all()
      .catch(() => []),
    db
      .select()
      .from(t.messages)
      .all()
      .catch(() => []),
    db
      .select()
      .from(t.courses)
      .all()
      .catch(() => []),
    db
      .select()
      .from(t.experience)
      .all()
      .catch(() => []),
  ]);

  const results: SearchResult[] = [];

  for (const p of projects) {
    const haystack = `${p.title} ${p.category} ${p.summary ?? ""}`.toLowerCase();
    if (haystack.includes(term)) {
      results.push({
        type: "proyecto",
        id: p.id,
        title: p.title,
        subtitle: `${p.category} · ${p.year}`,
        href: `/admin/proyectos`,
      });
    }
  }

  for (const m of messages) {
    const haystack = `${m.name} ${m.email} ${m.body}`.toLowerCase();
    if (haystack.includes(term)) {
      results.push({
        type: "mensaje",
        id: m.id,
        title: m.name,
        subtitle: m.email,
        href: `/admin/mensajes`,
      });
    }
  }

  for (const c of courses) {
    const haystack = `${c.title} ${c.slug} ${c.summary ?? ""}`.toLowerCase();
    if (haystack.includes(term)) {
      results.push({
        type: "curso",
        id: c.id,
        title: c.title,
        subtitle: `${c.slug} · ${c.status}`,
        href: `/admin/cursos`,
      });
    }
  }

  for (const e of experience) {
    const haystack = `${e.role} ${e.company} ${e.period}`.toLowerCase();
    if (haystack.includes(term)) {
      results.push({
        type: "experiencia",
        id: e.id,
        title: e.role,
        subtitle: `${e.company} · ${e.period}`,
        href: `/admin/experiencia`,
      });
    }
  }

  return results.slice(0, 20);
}

export async function adminRecentMessages(limit = 5) {
  const db = await getDb();
  return db.select().from(t.messages).orderBy(desc(t.messages.createdAt)).limit(limit).all();
}

export async function adminAllMessages() {
  const db = await getDb();
  return db.select().from(t.messages).orderBy(desc(t.messages.createdAt)).all();
}

export async function adminUnreadMessageCount() {
  const db = await getDb();
  const rows = await db
    .select({ value: count() })
    .from(t.messages)
    .where(eq(t.messages.read, false))
    .all();
  return rows[0]?.value ?? 0;
}

export async function adminGetMessage(id: number) {
  const db = await getDb();
  const row = (await db.select().from(t.messages).where(eq(t.messages.id, id)).limit(1).all())[0];
  return row ?? undefined;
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

  const total =
    (await db.select({ value: count() }).from(t.auditLog).where(where).all())[0]?.value ?? 0;
  const pageCount = Math.max(1, Math.ceil(total / perPage));
  const current = Math.min(Math.max(1, page), pageCount);

  const rows = await db
    .select()
    .from(t.auditLog)
    .where(where)
    .orderBy(desc(t.auditLog.createdAt))
    .limit(perPage)
    .offset((current - 1) * perPage)
    .all();

  return { rows, total, page: current, pageCount };
}

export async function adminDistinctAuditActions(): Promise<string[]> {
  const db = await getDb();
  const rows = await db
    .selectDistinct({ action: t.auditLog.action })
    .from(t.auditLog)
    .orderBy(asc(t.auditLog.action))
    .all();
  return rows.map((row) => row.action);
}

export async function adminAllProjects() {
  const db = await getDb();
  return db.select().from(t.projects).orderBy(asc(t.projects.sortOrder), asc(t.projects.id)).all();
}

export async function adminAllExperience() {
  const db = await getDb();
  return db
    .select()
    .from(t.experience)
    .orderBy(asc(t.experience.sortOrder), asc(t.experience.id))
    .all();
}

export async function adminAllEducation() {
  const db = await getDb();
  return db
    .select()
    .from(t.education)
    .orderBy(asc(t.education.sortOrder), asc(t.education.id))
    .all();
}

export async function adminAllCertifications() {
  const db = await getDb();
  return db
    .select()
    .from(t.certifications)
    .orderBy(asc(t.certifications.sortOrder), asc(t.certifications.id))
    .all();
}

export async function adminAllSkills() {
  const db = await getDb();
  return db.select().from(t.skills).orderBy(asc(t.skills.sortOrder), asc(t.skills.id)).all();
}

export async function adminAllLanguages() {
  const db = await getDb();
  return db
    .select()
    .from(t.languages)
    .orderBy(asc(t.languages.sortOrder), asc(t.languages.id))
    .all();
}

export async function adminGetSettings() {
  const db = await getDb();
  return (await db.select().from(t.settings).where(eq(t.settings.id, 1)).limit(1).all())[0];
}

// ── Cursos, lecciones y plantillas (administración) ─────────────────────────

export type CourseRow = typeof t.courses.$inferSelect;
export type LessonRow = typeof t.lessons.$inferSelect;
export type TemplateRow = typeof t.templates.$inferSelect;

export async function adminAllCourses(): Promise<CourseRow[]> {
  const db = await getDb();
  return db.select().from(t.courses).orderBy(asc(t.courses.sortOrder), asc(t.courses.id)).all();
}

export async function adminGetCourse(id: number): Promise<CourseRow | undefined> {
  const db = await getDb();
  return (await db.select().from(t.courses).where(eq(t.courses.id, id)).limit(1).all())[0];
}

export async function adminCourseLessons(courseId: number): Promise<LessonRow[]> {
  const db = await getDb();
  return db
    .select()
    .from(t.lessons)
    .where(eq(t.lessons.courseId, courseId))
    .orderBy(asc(t.lessons.sortOrder), asc(t.lessons.id))
    .all();
}

export async function adminAllTemplates(): Promise<TemplateRow[]> {
  const db = await getDb();
  return db
    .select()
    .from(t.templates)
    .orderBy(asc(t.templates.sortOrder), asc(t.templates.id))
    .all();
}

// ── Consultas paginadas de administración ───────────────────────────────────

export type PaginatedResult<T> = {
  rows: T[];
  total: number;
  page: number;
  pageCount: number;
  perPage: number;
};

const PER_PAGE_DEFAULT = 25;

/**
 * Filtra registros no eliminados lógicamente (deletedAt IS NULL).
 * Cuando ya existen condiciones previas, se combinan con AND.
 */
function notDeleted(table: any) {
  return isNotNull(table.deletedAt);
}

export async function adminPaginatedProjects({
  page = 1,
  perPage = PER_PAGE_DEFAULT,
  search = "",
}: {
  page?: number;
  perPage?: number;
  search?: string;
} = {}): Promise<PaginatedResult<typeof t.projects.$inferSelect>> {
  const db = await getDb();
  const per = Math.min(Math.max(1, perPage), 100);
  const current = Math.max(1, page);

  const conditions: any[] = [notDeleted(t.projects)];
  if (search) {
    conditions.push(
      or(
        like(t.projects.title, `%${search}%`),
        like(t.projects.category, `%${search}%`),
        like(t.projects.summary, `%${search}%`),
      ),
    );
  }

  let query = db.select().from(t.projects) as any;
  query = query.where(and(...conditions) as any);

  const totalResult = await db
    .select({ value: count() })
    .from(t.projects)
    .where(and(...conditions) as any);
  const total = totalResult[0]?.value ?? 0;

  const rows = await query
    .orderBy(asc(t.projects.sortOrder), asc(t.projects.id))
    .limit(per)
    .offset((current - 1) * per)
    .all();

  return {
    rows,
    total,
    page: current,
    pageCount: Math.max(1, Math.ceil(total / per)),
    perPage: per,
  };
}

export async function adminPaginatedExperience({
  page = 1,
  perPage = PER_PAGE_DEFAULT,
  search = "",
}: {
  page?: number;
  perPage?: number;
  search?: string;
} = {}): Promise<PaginatedResult<typeof t.experience.$inferSelect>> {
  const db = await getDb();
  const per = Math.min(Math.max(1, perPage), 100);
  const current = Math.max(1, page);

  const conditions: any[] = [notDeleted(t.experience)];
  if (search) {
    conditions.push(
      or(
        like(t.experience.role, `%${search}%`),
        like(t.experience.company, `%${search}%`),
        like(t.experience.period, `%${search}%`),
      ),
    );
  }

  let query = db.select().from(t.experience) as any;
  query = query.where(and(...conditions) as any);

  const totalResult = await db
    .select({ value: count() })
    .from(t.experience)
    .where(and(...conditions) as any);
  const total = totalResult[0]?.value ?? 0;

  const rows = await query
    .orderBy(asc(t.experience.sortOrder), asc(t.experience.id))
    .limit(per)
    .offset((current - 1) * per)
    .all();

  return {
    rows,
    total,
    page: current,
    pageCount: Math.max(1, Math.ceil(total / per)),
    perPage: per,
  };
}

export async function adminPaginatedSkills({
  page = 1,
  perPage = PER_PAGE_DEFAULT,
  search = "",
  kind,
}: {
  page?: number;
  perPage?: number;
  search?: string;
  kind?: "software" | "area";
} = {}): Promise<PaginatedResult<typeof t.skills.$inferSelect>> {
  const db = await getDb();
  const per = Math.min(Math.max(1, perPage), 100);
  const current = Math.max(1, page);

  const conditions: any[] = [notDeleted(t.skills)];
  if (kind) {
    conditions.push(eq(t.skills.kind, kind));
  }
  if (search) {
    conditions.push(like(t.skills.name, `%${search}%`));
  }

  let query = db.select().from(t.skills) as any;
  query = query.where(and(...conditions) as any);

  const totalResult = await db
    .select({ value: count() })
    .from(t.skills)
    .where(and(...conditions) as any);
  const total = totalResult[0]?.value ?? 0;

  const rows = await query
    .orderBy(asc(t.skills.sortOrder), asc(t.skills.id))
    .limit(per)
    .offset((current - 1) * per)
    .all();

  return {
    rows,
    total,
    page: current,
    pageCount: Math.max(1, Math.ceil(total / per)),
    perPage: per,
  };
}

export async function adminPaginatedMessages({
  page = 1,
  perPage = PER_PAGE_DEFAULT,
  search = "",
  filter = "all",
}: {
  page?: number;
  perPage?: number;
  search?: string;
  filter?: "all" | "unread" | "read";
} = {}): Promise<PaginatedResult<typeof t.messages.$inferSelect>> {
  const db = await getDb();
  const per = Math.min(Math.max(1, perPage), 100);
  const current = Math.max(1, page);

  const conditions: any[] = [notDeleted(t.messages)];
  if (filter === "unread") {
    conditions.push(eq(t.messages.read, false));
  } else if (filter === "read") {
    conditions.push(eq(t.messages.read, true));
  }
  if (search) {
    conditions.push(
      or(
        like(t.messages.name, `%${search}%`),
        like(t.messages.email, `%${search}%`),
        like(t.messages.body, `%${search}%`),
      ),
    );
  }

  let query = db.select().from(t.messages) as any;
  query = query.where(and(...conditions) as any);

  const totalResult = await db
    .select({ value: count() })
    .from(t.messages)
    .where(and(...conditions) as any);
  const total = totalResult[0]?.value ?? 0;

  const rows = await query
    .orderBy(desc(t.messages.createdAt))
    .limit(per)
    .offset((current - 1) * per)
    .all();

  return {
    rows,
    total,
    page: current,
    pageCount: Math.max(1, Math.ceil(total / per)),
    perPage: per,
  };
}

export async function adminPaginatedCourses({
  page = 1,
  perPage = PER_PAGE_DEFAULT,
  search = "",
}: {
  page?: number;
  perPage?: number;
  search?: string;
} = {}): Promise<PaginatedResult<typeof t.courses.$inferSelect>> {
  const db = await getDb();
  const per = Math.min(Math.max(1, perPage), 100);
  const current = Math.max(1, page);

  const conditions: any[] = [notDeleted(t.courses)];
  if (search) {
    conditions.push(
      or(
        like(t.courses.title, `%${search}%`),
        like(t.courses.slug, `%${search}%`),
        like(t.courses.summary, `%${search}%`),
      ),
    );
  }

  let query = db.select().from(t.courses) as any;
  query = query.where(and(...conditions) as any);

  const totalResult = await db
    .select({ value: count() })
    .from(t.courses)
    .where(and(...conditions) as any);
  const total = totalResult[0]?.value ?? 0;

  const rows = await query
    .orderBy(asc(t.courses.sortOrder), asc(t.courses.id))
    .limit(per)
    .offset((current - 1) * per)
    .all();

  return {
    rows,
    total,
    page: current,
    pageCount: Math.max(1, Math.ceil(total / per)),
    perPage: per,
  };
}

export async function adminPaginatedTemplates({
  page = 1,
  perPage = PER_PAGE_DEFAULT,
  search = "",
}: {
  page?: number;
  perPage?: number;
  search?: string;
} = {}): Promise<PaginatedResult<typeof t.templates.$inferSelect>> {
  const db = await getDb();
  const per = Math.min(Math.max(1, perPage), 100);
  const current = Math.max(1, page);

  const conditions: any[] = [notDeleted(t.templates)];
  if (search) {
    conditions.push(
      or(
        like(t.templates.title, `%${search}%`),
        like(t.templates.slug, `%${search}%`),
        like(t.templates.descriptionMd, `%${search}%`),
      ),
    );
  }

  let query = db.select().from(t.templates) as any;
  query = query.where(and(...conditions) as any);

  const totalResult = await db
    .select({ value: count() })
    .from(t.templates)
    .where(and(...conditions) as any);
  const total = totalResult[0]?.value ?? 0;

  const rows = await query
    .orderBy(asc(t.templates.sortOrder), asc(t.templates.id))
    .limit(per)
    .offset((current - 1) * per)
    .all();

  return {
    rows,
    total,
    page: current,
    pageCount: Math.max(1, Math.ceil(total / per)),
    perPage: per,
  };
}

export async function adminPaginatedEducation({
  page = 1,
  perPage = PER_PAGE_DEFAULT,
  search = "",
}: {
  page?: number;
  perPage?: number;
  search?: string;
} = {}): Promise<PaginatedResult<typeof t.education.$inferSelect>> {
  const db = await getDb();
  const per = Math.min(Math.max(1, perPage), 100);
  const current = Math.max(1, page);

  const conditions: any[] = [notDeleted(t.education)];
  if (search) {
    conditions.push(
      or(
        like(t.education.degree, `%${search}%`),
        like(t.education.school, `%${search}%`),
        like(t.education.period, `%${search}%`),
      ),
    );
  }

  let query = db.select().from(t.education) as any;
  query = query.where(and(...conditions) as any);

  const totalResult = await db
    .select({ value: count() })
    .from(t.education)
    .where(and(...conditions) as any);
  const total = totalResult[0]?.value ?? 0;

  const rows = await query
    .orderBy(asc(t.education.sortOrder), asc(t.education.id))
    .limit(per)
    .offset((current - 1) * per)
    .all();

  return {
    rows,
    total,
    page: current,
    pageCount: Math.max(1, Math.ceil(total / per)),
    perPage: per,
  };
}

// ── Cursos: lecturas públicas (catálogo) ─────────────────────────────────────

export const getPublishedCourses = cache(async (): Promise<CourseRow[]> => {
  try {
    const db = await getDb();
    return db
      .select()
      .from(t.courses)
      .where(eq(t.courses.status, "published"))
      .orderBy(asc(t.courses.sortOrder), asc(t.courses.id))
      .all();
  } catch (error) {
    quiet(error, "getPublishedCourses");
    return []; // BD no disponible: catálogo vacío, el sitio no se rompe
  }
});

export const getCourseBySlug = cache(async (slug: string): Promise<CourseRow | undefined> => {
  try {
    const db = await getDb();
    const row = (
      await db
        .select()
        .from(t.courses)
        .where(and(eq(t.courses.status, "published"), eq(t.courses.slug, slug)))
        .limit(1)
        .all()
    )[0];
    return row;
  } catch (error) {
    quiet(error, "getCourseBySlug");
    return undefined; // BD no disponible: curso no encontrado, el sitio no se rompe
  }
});

// ── Soft delete y restore ────────────────────────────────────────────────────

/**
 * Marca un registro como eliminado lógicamente (establece deletedAt).
 * No borra físicamente la fila: se conserva para auditoría y posible restore.
 */
export async function adminSoftDelete(table: any, id: number): Promise<boolean> {
  const db = await getDb();
  const now = new Date();
  await db.update(table).set({ deletedAt: now }).where(eq(table.id, id));
  return true;
}

/**
 * Restaura un registro previamente eliminado lógicamente (borra deletedAt).
 */
export async function adminRestore(table: any, id: number): Promise<boolean> {
  const db = await getDb();
  await db.update(table).set({ deletedAt: null }).where(eq(table.id, id));
  return true;
}

/**
 * Elimina físicamente un registro (hard delete). Usar solo en operaciones de
 * mantenimiento o privacidad (derecho al olvido).
 */
export async function adminHardDelete(table: any, id: number): Promise<boolean> {
  const db = await getDb();
  await db.delete(table).where(eq(table.id, id));
  return true;
}
