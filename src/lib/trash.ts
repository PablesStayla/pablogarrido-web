/**
 * Tipos compartidos de la papelera (borrado suave). Módulo puro para poder
 * importarse desde la capa de datos, las server actions y las pruebas.
 */

export const TRASH_TABLES = [
  "project",
  "course",
  "template",
  "experience",
  "education",
  "certification",
  "skill",
  "language",
] as const;

export type TrashTable = (typeof TRASH_TABLES)[number];

export const TRASH_LABELS: Record<TrashTable, string> = {
  project: "Proyecto",
  course: "Curso",
  template: "Plantilla",
  experience: "Experiencia",
  education: "Formación",
  certification: "Certificación",
  skill: "Habilidad",
  language: "Idioma",
};

const KNOWN = new Set<string>(TRASH_TABLES);

export function isTrashTable(value: unknown): value is TrashTable {
  return typeof value === "string" && KNOWN.has(value);
}

/** Etiqueta singular de la entidad para la auditoría ("proyecto", "curso"…). */
export const TRASH_ENTITY: Record<TrashTable, string> = {
  project: "proyecto",
  course: "curso",
  template: "plantilla",
  experience: "experiencia",
  education: "educación",
  certification: "certificación",
  skill: "habilidad",
  language: "idioma",
};

/** Tag de caché que debe invalidarse al restaurar/purgar cada entidad. */
export const TRASH_TAG: Record<
  TrashTable,
  "projects" | "courses" | "experience" | "education" | "skills" | "languages"
> = {
  project: "projects",
  course: "courses",
  template: "courses",
  experience: "experience",
  education: "education",
  certification: "education",
  skill: "skills",
  language: "languages",
};
