/**
 * Filtros puros del listado público de proyectos (pestañas + búsqueda).
 * Viven fuera del componente cliente para poder probarlos sin DOM.
 */
import type { PublicProject } from "@/lib/data";

export type FilterTab = "todos" | "mvp" | "simuladores" | "investigacion";

type ProjectFields = Pick<
  PublicProject,
  "slug" | "category" | "tags" | "developmentStatus" | "title" | "summary"
>;

function includesAny(text: string, needles: readonly string[]): boolean {
  return needles.some((needle) => text.includes(needle));
}

function hasTagContaining(project: ProjectFields, needle: string): boolean {
  return project.tags.some((tag) => tag.toLowerCase().includes(needle));
}

// Una regla por pestaña: añadir una pestaña es añadir una entrada, no otra rama.
const TAB_MATCHERS: Record<FilterTab, (project: ProjectFields) => boolean> = {
  todos: () => true,
  mvp: (project) => project.developmentStatus === "mvp",
  simuladores: (project) =>
    includesAny(project.slug, ["simulacion", "analitica"]) ||
    includesAny(project.category.toLowerCase(), ["analítica", "modelamiento"]),
  investigacion: (project) =>
    includesAny(project.category.toLowerCase(), ["tesis", "codelco", "fondecyt"]) ||
    hasTagContaining(project, "cfd"),
};

export function matchesTab(project: ProjectFields, tab: FilterTab): boolean {
  return TAB_MATCHERS[tab](project);
}

export function matchesQuery(project: ProjectFields, query: string): boolean {
  if (!query) return true;
  const q = query.toLowerCase();
  const fields = [project.title, project.summary, project.category];
  return fields.some((field) => field.toLowerCase().includes(q)) || hasTagContaining(project, q);
}
