import type { Project } from "@/lib/content";

export type ProjectCategoryId = "all" | "cfd" | "hydrometallurgy" | "data-analytics";

export type ProjectCategory = {
  id: ProjectCategoryId;
  label: string;
  keywords: readonly string[];
};

export const PROJECT_CATEGORIES: readonly ProjectCategory[] = [
  { id: "all", label: "Todos", keywords: [] },
  {
    id: "cfd",
    label: "CFD",
    keywords: ["cfd", "openfoam", "ansys", "fluent", "minihidrociclones", "modelamiento"],
  },
  {
    id: "hydrometallurgy",
    label: "Hidrometalurgia",
    keywords: [
      "hidrometalurgia",
      "lixiviacion",
      "mojabilidad",
      "infiltracion",
      "frx",
      "drx",
      "bet",
    ],
  },
  {
    id: "data-analytics",
    label: "Analítica de datos",
    keywords: [
      "analitica",
      "analisis parametrico",
      "datos",
      "python",
      "typescript",
      "mcp",
      "sql",
      "power bi",
      "tableau",
    ],
  },
];

/** Normaliza texto para búsqueda insensible a mayúsculas, tildes y espacios extra. */
export function normalizeSearchText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/** Comprueba si un proyecto pertenece a la categoría predefinida seleccionada. */
export function matchesProjectCategory<
  T extends Pick<Project, "title" | "tags"> & Partial<Pick<Project, "category" | "summary">>,
>(project: T, categoryId: ProjectCategoryId): boolean {
  if (categoryId === "all") return true;
  const category = PROJECT_CATEGORIES.find((item) => item.id === categoryId);
  if (!category) return true;
  const haystack = normalizeSearchText(
    [project.title, project.category ?? "", project.summary ?? "", ...project.tags].join(" "),
  );
  return category.keywords.some((keyword) => haystack.includes(normalizeSearchText(keyword)));
}

/**
 * Filtra la lista de proyectos por categoría predefinida y coincidencia parcial en título o etiquetas.
 * Si la consulta está vacía y la categoría es "all", devuelve todos los proyectos.
 */
export function filterProjects<
  T extends Pick<Project, "title" | "tags"> & Partial<Pick<Project, "category" | "summary">>,
>(projects: readonly T[], query: string, categoryId: ProjectCategoryId = "all"): T[] {
  const byCategory =
    categoryId === "all"
      ? [...projects]
      : projects.filter((project) => matchesProjectCategory(project, categoryId));
  const normalizedQuery = normalizeSearchText(query);
  if (!normalizedQuery) return byCategory;

  return byCategory.filter((project) => {
    if (normalizeSearchText(project.title).includes(normalizedQuery)) return true;
    return project.tags.some((tag) => normalizeSearchText(tag).includes(normalizedQuery));
  });
}

/** Firma estable del conjunto de proyectos visibles para detectar cambios de resultado. */
export function projectResultsKey<T extends { id: number | string }>(
  projects: readonly T[],
): string {
  return projects.map((project) => project.id).join(",");
}

/** Devuelve las etiquetas más frecuentes de los proyectos manteniendo el orden de aparición. */
export function topProjectTags<T extends Pick<Project, "tags">>(
  projects: readonly T[],
  limit = 4,
): string[] {
  const counts = new Map<string, { label: string; count: number }>();
  for (const project of projects) {
    for (const rawTag of project.tags) {
      const label = rawTag.trim();
      if (!label) continue;
      const key = normalizeSearchText(label);
      const existing = counts.get(key);
      if (existing) existing.count += 1;
      else counts.set(key, { label, count: 1 });
    }
  }
  return [...counts.values()]
    .sort((a, b) => b.count - a.count)
    .slice(0, Math.max(0, limit))
    .map((entry) => entry.label);
}
