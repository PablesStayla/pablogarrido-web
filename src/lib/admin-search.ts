/**
 * Utilidades puras de búsqueda global para el Dashboard del panel admin.
 * Permite indexar, normalizar (insensible a mayúsculas y tildes) y filtrar
 * proyectos, mensajes y cursos de forma determinista.
 */

export type AdminSearchEntityKind = "project" | "message" | "course";

export type AdminSearchItem = {
  kind: AdminSearchEntityKind;
  id: number;
  title: string;
  subtitle: string;
  meta: string;
  badge?: string;
  href: string;
  searchText: string;
};

export type AdminSearchGroupedResults = {
  projects: AdminSearchItem[];
  messages: AdminSearchItem[];
  courses: AdminSearchItem[];
  total: number;
};

const MAX_QUERY_LENGTH = 120;

/** Limpia la consulta de búsqueda (recorta espacios y acota la longitud). */
export function normalizeAdminSearchQuery(value: unknown): string {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, MAX_QUERY_LENGTH);
}

/** Normaliza texto para comparar sin distinción de mayúsculas ni tildes. */
export function normalizeSearchText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("es-CL")
    .trim();
}

/** Divide la consulta en términos únicos no vacíos normalizados. */
export function tokenizeAdminSearchQuery(query: unknown): string[] {
  const normalized = normalizeSearchText(normalizeAdminSearchQuery(query));
  if (!normalized) return [];
  return [...new Set(normalized.split(/\s+/).filter(Boolean))];
}

/** Convierte un proyecto en elemento indexable para la búsqueda global. */
export function buildProjectSearchItem(project: {
  id: number;
  title: string;
  category: string;
  year: string;
  summary: string;
  tags: string[];
  featured: boolean;
}): AdminSearchItem {
  const tags = Array.isArray(project.tags) ? project.tags : [];
  const rawSearch = [project.title, project.category, project.year, project.summary, ...tags].join(
    " ",
  );
  return {
    kind: "project",
    id: project.id,
    title: project.title,
    subtitle: project.summary,
    meta: `${project.category} · ${project.year}`,
    badge: project.featured ? "Destacado" : undefined,
    href: `/admin/proyectos#proyecto-${project.id}`,
    searchText: normalizeSearchText(rawSearch),
  };
}

/** Convierte un mensaje de contacto en elemento indexable para la búsqueda global. */
export function buildMessageSearchItem(message: {
  id: number;
  name: string;
  email: string;
  body: string;
  read: boolean;
}): AdminSearchItem {
  const rawSearch = [message.name, message.email, message.body].join(" ");
  return {
    kind: "message",
    id: message.id,
    title: message.name,
    subtitle: message.body,
    meta: message.email,
    badge: message.read ? "Leído" : "Sin leer",
    href: `/admin/mensajes#mensaje-${message.id}`,
    searchText: normalizeSearchText(rawSearch),
  };
}

/** Convierte un curso en elemento indexable para la búsqueda global. */
export function buildCourseSearchItem(course: {
  id: number;
  title: string;
  slug: string;
  summary: string;
  status: string;
}): AdminSearchItem {
  const statusLabel = course.status === "published" ? "Publicado" : "Borrador";
  const rawSearch = [course.title, course.slug, course.summary, statusLabel].join(" ");
  return {
    kind: "course",
    id: course.id,
    title: course.title,
    subtitle: course.summary,
    meta: course.slug,
    badge: statusLabel,
    href: `/admin/cursos/${course.id}`,
    searchText: normalizeSearchText(rawSearch),
  };
}

/** Evalúa si un elemento contiene todos los términos de la consulta. */
export function matchesAdminSearchItem(item: AdminSearchItem, tokens: string[]): boolean {
  if (tokens.length === 0) return false;
  return tokens.every((token) => item.searchText.includes(token));
}

/**
 * Filtra y agrupa resultados por categoría (`projects`, `messages`, `courses`).
 * Si `limitPerGroup` es finito, limita cada grupo respetando el total real encontrado.
 */
export function filterAdminSearchItems(
  items: AdminSearchItem[],
  query: unknown,
  limitPerGroup = 6,
): AdminSearchGroupedResults {
  const tokens = tokenizeAdminSearchQuery(query);
  if (tokens.length === 0) {
    return { projects: [], messages: [], courses: [], total: 0 };
  }

  const projects: AdminSearchItem[] = [];
  const messages: AdminSearchItem[] = [];
  const courses: AdminSearchItem[] = [];
  let total = 0;

  for (const item of items) {
    if (!matchesAdminSearchItem(item, tokens)) continue;
    total += 1;
    if (item.kind === "project" && projects.length < limitPerGroup) {
      projects.push(item);
    } else if (item.kind === "message" && messages.length < limitPerGroup) {
      messages.push(item);
    } else if (item.kind === "course" && courses.length < limitPerGroup) {
      courses.push(item);
    }
  }

  return { projects, messages, courses, total };
}

/** Construye la URL de `/admin` con el parámetro `?q=` cuando hay consulta activa. */
export function buildDashboardSearchHref(query: unknown): string {
  const normalized = normalizeAdminSearchQuery(query);
  if (!normalized) return "/admin";
  return `/admin?q=${encodeURIComponent(normalized)}`;
}
