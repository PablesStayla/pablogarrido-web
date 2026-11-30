/**
 * Búsqueda global del panel (/admin/buscar): hasta 5 coincidencias por sección.
 * Cada sección es una consulta independiente más un mapeo puro a GlobalSearchHit;
 * añadir una sección es añadir una entrada a SEARCHES.
 */
import { and, asc, desc, ilike, isNull, or, sql } from "drizzle-orm";
import { getDb } from "@/db";
import * as t from "@/db/schema";
import { likeTerm } from "@/lib/data/shared";

export type GlobalSearchHit = {
  entity: string;
  title: string;
  detail: string;
  href: string;
};

type Db = Awaited<ReturnType<typeof getDb>>;
type Search = (db: Db, like: string) => Promise<GlobalSearchHit[]>;

const LIMIT = 5;

function statusLabel(status: string, feminine = false): string {
  if (status === "published") return feminine ? "publicada" : "publicado";
  return "borrador";
}

const adminHref = (section: string, value: string) =>
  `/admin/${section}?q=${encodeURIComponent(value)}`;

// ————— Mapeos puros fila → resultado —————

export const toHit = {
  project: (row: { title: string; category: string; year: string | number }) => ({
    entity: "Proyecto",
    title: row.title,
    detail: `${row.category} · ${row.year}`,
    href: adminHref("proyectos", row.title),
  }),
  course: (row: { title: string; slug: string; status: string }) => ({
    entity: "Curso",
    title: row.title,
    detail: `${row.slug} · ${statusLabel(row.status)}`,
    href: adminHref("cursos", row.slug),
  }),
  template: (row: { title: string; slug: string; status: string }) => ({
    entity: "Plantilla",
    title: row.title,
    detail: `${row.slug} · ${statusLabel(row.status, true)}`,
    href: adminHref("plantillas", row.slug),
  }),
  experience: (row: { role: string; company: string; period: string }) => ({
    entity: "Experiencia",
    title: row.role,
    detail: `${row.company} · ${row.period}`,
    href: adminHref("experiencia", row.role),
  }),
  education: (row: { degree: string; school: string; period: string }) => ({
    entity: "Formación",
    title: row.degree,
    detail: `${row.school} · ${row.period}`,
    href: adminHref("educacion", row.degree),
  }),
  message: (row: { name: string; email: string }) => ({
    entity: "Mensaje",
    title: row.name,
    detail: row.email,
    href: adminHref("mensajes", row.email),
  }),
} satisfies Record<string, (row: never) => GlobalSearchHit>;

// ————— Consultas por sección (el orden fija el orden de los resultados) —————

const searchProjects: Search = async (db, like) =>
  (
    await db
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
      .limit(LIMIT)
  ).map(toHit.project);

const searchCourses: Search = async (db, like) =>
  (
    await db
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
      .limit(LIMIT)
  ).map(toHit.course);

const searchTemplates: Search = async (db, like) =>
  (
    await db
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
      .limit(LIMIT)
  ).map(toHit.template);

const searchExperience: Search = async (db, like) =>
  (
    await db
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
      .limit(LIMIT)
  ).map(toHit.experience);

const searchEducation: Search = async (db, like) =>
  (
    await db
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
      .limit(LIMIT)
  ).map(toHit.education);

const searchMessages: Search = async (db, like) =>
  (
    await db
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
      .limit(LIMIT)
  ).map(toHit.message);

const SEARCHES: readonly Search[] = [
  searchProjects,
  searchCourses,
  searchTemplates,
  searchExperience,
  searchEducation,
  searchMessages,
];

/** Busca en todas las secciones con una conexión dada (inyectable en pruebas). */
export async function globalSearch(db: Db, query: string): Promise<GlobalSearchHit[]> {
  const term = query.trim();
  if (!term) return [];
  const like = likeTerm(term);
  const sections = await Promise.all(SEARCHES.map((search) => search(db, like)));
  return sections.flat();
}

/** Búsqueda global del panel: devuelve hasta 5 coincidencias por sección. */
export async function adminGlobalSearch(query: string): Promise<GlobalSearchHit[]> {
  if (!query.trim()) return [];
  return globalSearch(await getDb(), query);
}
