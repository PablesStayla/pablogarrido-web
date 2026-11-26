/** Utilidades puras para leer y comparar versiones guardadas en `audit_log`. */

/** Eventos de auditoría con un estado anterior restaurable. */
export const RESTORABLE_EVENTS = new Set([
  "content.save_settings",
  "content.update_project",
  "content.delete_project",
  "content.update_experience",
  "content.delete_experience",
  "content.update_education",
  "content.delete_education",
  "content.update_certification",
  "content.delete_certification",
  "content.update_language",
  "content.delete_language",
  "content.update_skill",
  "content.delete_skill",
  "content.update_course",
  "content.delete_course",
  "content.update_lesson",
  "content.delete_lesson",
  "content.update_template",
  "content.delete_template",
]);

export function isRestorableEvent(event: string): boolean {
  return RESTORABLE_EVENTS.has(event);
}

export type VersionRecord = Record<string, unknown>;

export type ParsedDiff = {
  before: VersionRecord | null;
  after: VersionRecord | null;
};

function asRecord(value: unknown): VersionRecord | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as VersionRecord)
    : null;
}

/** Parsea el JSON de `audit_log.diff` sin lanzar si está vacío o corrupto. */
export function parseVersionDiff(diff: string): ParsedDiff {
  if (!diff) return { before: null, after: null };
  try {
    const parsed = JSON.parse(diff) as { before?: unknown; after?: unknown };
    return { before: asRecord(parsed.before), after: asRecord(parsed.after) };
  } catch {
    return { before: null, after: null };
  }
}

export type ChangedField = { field: string; before: unknown; after: unknown };

const IGNORED_FIELDS = new Set(["id", "createdAt", "updatedAt"]);

/** Campos cuyo valor difiere entre dos versiones. */
export function changedContentFields(before: VersionRecord, after: VersionRecord): ChangedField[] {
  const fields = new Set([...Object.keys(before), ...Object.keys(after)]);
  return [...fields]
    .filter((field) => !IGNORED_FIELDS.has(field))
    .filter((field) => JSON.stringify(before[field]) !== JSON.stringify(after[field]))
    .map((field) => ({ field, before: before[field], after: after[field] }));
}

/** Representación legible y acotada de un valor de versión. */
function esValorVacio(value: unknown): boolean {
  return value === null || value === undefined || value === "";
}

export function readableValue(value: unknown, limit = 400): string {
  if (esValorVacio(value)) return "—";
  const text = typeof value === "string" ? value : JSON.stringify(value);
  return text.length > limit ? `${text.slice(0, limit)}…` : text;
}
