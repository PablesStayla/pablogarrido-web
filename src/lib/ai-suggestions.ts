/**
 * Servicio de datos del asistente editorial IA ("Mejora IA").
 *
 * Garantías:
 * - `generateAiSuggestions` NUNCA modifica contenido: solo inserta filas
 *   `pending` en `ai_suggestions`. El contenido publicado lo toca únicamente
 *   `applySuggestion`, y solo con sesión de admin + whitelist + comparación
 *   anti-drift (si el valor cambió desde que se generó, se marca `stale`).
 * - Todo lo que la IA puede escribir pasa por `ALLOWED_TARGETS`
 *   (src/lib/assistant/suggest.ts); el resto se rechaza.
 * - Errores de proveedor/BD nunca tumban el sitio: los callers degradan a
 *   un mensaje legible (mismo patrón que reindex-assistant).
 */

import { and, asc, count, desc, eq, isNull } from "drizzle-orm";
import type { Db } from "@/db";
import * as t from "@/db/schema";
import {
  ALLOWED_TARGETS,
  buildSuggestionPrompt,
  type ContentSnapshot,
  isAllowedField,
  MAX_SNAPSHOT_ENTRIES,
  parseSuggestions,
  pendingKey,
  suggestChatComplete,
  suggestConfig,
  truncateForSnapshot,
} from "@/lib/assistant/suggest";

export type AiSuggestionRow = typeof t.aiSuggestions.$inferSelect;
export type SuggestionStatus = "pending" | "applied" | "rejected" | "stale";

type DbLike = Pick<Db, "select" | "insert" | "update" | "delete">;
type SoftTable =
  | typeof t.projects
  | typeof t.courses
  | typeof t.templates
  | typeof t.experience
  | typeof t.education
  | typeof t.certifications
  | typeof t.skills
  | typeof t.languages;

const SOFT_TABLES: Record<string, SoftTable> = {
  projects: t.projects,
  courses: t.courses,
  templates: t.templates,
  experience: t.experience,
  education: t.education,
  certifications: t.certifications,
  skills: t.skills,
  languages: t.languages,
};

const TIMESTAMPED_TARGETS = new Set(["settings", "projects", "courses", "templates"]);

// ── Snapshot de contenido publicado ──────────────────────────────────────────

type SnapshotSource = {
  target: string;
  fields: readonly string[];
  rows: Array<Record<string, unknown>>;
};

type SnapshotFieldInput = {
  target: string;
  targetId: number;
  field: string;
  value: unknown;
};

function appendSnapshotField(entries: ContentSnapshot, input: SnapshotFieldInput): void {
  if (typeof input.value !== "string" || entries.length >= MAX_SNAPSHOT_ENTRIES) return;
  const trimmed = input.value.trim();
  if (!trimmed) return;
  entries.push({
    target: input.target,
    targetId: input.targetId,
    field: input.field,
    value: truncateForSnapshot(trimmed),
  });
}

function appendTableRows(entries: ContentSnapshot, source: SnapshotSource): void {
  for (const row of source.rows) {
    const targetId = Number(row.id);
    for (const field of source.fields) {
      appendSnapshotField(entries, {
        target: source.target,
        targetId,
        field,
        value: row[field],
      });
    }
  }
}

async function fetchSoftRows(
  db: Db,
  table: SoftTable,
  limit: number,
  publishedOnly = false,
): Promise<Array<Record<string, unknown>>> {
  const filter = publishedOnly
    ? and(eq((table as typeof t.courses).status, "published"), isNull(table.deletedAt))
    : isNull(table.deletedAt);
  const rows = await db
    .select()
    .from(table)
    .where(filter)
    .orderBy(asc(table.sortOrder), asc(table.id))
    .limit(limit);
  return rows as unknown as Array<Record<string, unknown>>;
}

async function loadSnapshotSources(db: Db): Promise<SnapshotSource[]> {
  const specs: Array<{ target: string; table: SoftTable; limit: number; publishedOnly?: boolean }> =
    [
      { target: "projects", table: t.projects, limit: 40 },
      { target: "courses", table: t.courses, limit: 40, publishedOnly: true },
      { target: "templates", table: t.templates, limit: 40, publishedOnly: true },
      { target: "experience", table: t.experience, limit: 40 },
      { target: "education", table: t.education, limit: 40 },
      { target: "certifications", table: t.certifications, limit: 60 },
      { target: "skills", table: t.skills, limit: 60 },
      { target: "languages", table: t.languages, limit: 20 },
    ];
  return Promise.all(
    specs.map(async (spec) => ({
      target: spec.target,
      fields: ALLOWED_TARGETS[spec.target],
      rows: await fetchSoftRows(db, spec.table, spec.limit, spec.publishedOnly),
    })),
  );
}

export async function collectContentSnapshot(db: Db): Promise<ContentSnapshot> {
  const entries: ContentSnapshot = [];
  const [settingsRow] = await db.select().from(t.settings).where(eq(t.settings.id, 1)).limit(1);
  if (settingsRow) {
    const record = settingsRow as unknown as Record<string, unknown>;
    for (const field of ALLOWED_TARGETS.settings) {
      appendSnapshotField(entries, {
        target: "settings",
        targetId: 1,
        field,
        value: record[field],
      });
    }
  }

  for (const source of await loadSnapshotSources(db)) {
    appendTableRows(entries, source);
  }
  return entries.slice(0, MAX_SNAPSHOT_ENTRIES);
}

// ── Generación (solo inserta `pending`) ─────────────────────────────────────

export type GenerateResult = {
  configured: boolean;
  created: number;
  rejected: number;
  skippedPending: number;
};

async function loadExistingPendingKeys(db: Db): Promise<Set<string>> {
  const existing = await db
    .select({
      target: t.aiSuggestions.target,
      targetId: t.aiSuggestions.targetId,
      field: t.aiSuggestions.field,
      suggestedValue: t.aiSuggestions.suggestedValue,
    })
    .from(t.aiSuggestions)
    .where(eq(t.aiSuggestions.status, "pending"))
    .limit(500);
  return new Set(existing.map(pendingKey));
}

async function persistFreshSuggestions(
  db: Db,
  suggestions: ReturnType<typeof parseSuggestions>["suggestions"],
): Promise<{ created: number; skippedPending: number }> {
  const existingKeys = await loadExistingPendingKeys(db);
  const fresh = suggestions.filter((suggestion) => !existingKeys.has(pendingKey(suggestion)));
  if (fresh.length > 0) {
    await db.insert(t.aiSuggestions).values(fresh);
  }
  return { created: fresh.length, skippedPending: suggestions.length - fresh.length };
}

async function fetchSnapshotAndRaw(
  db: Db,
  config: NonNullable<ReturnType<typeof suggestConfig>>,
  options: { fetchImpl?: typeof fetch; log: (message: string) => void },
): Promise<{ snapshot: ContentSnapshot; raw: string }> {
  const snapshot = await collectContentSnapshot(db);
  if (snapshot.length === 0) {
    throw new Error("snapshot de contenido vacío — abortar generación");
  }
  options.log(`[ai-suggestions] snapshot: ${snapshot.length} campos`);
  const { system, user } = buildSuggestionPrompt(snapshot);
  const raw = await suggestChatComplete(config, system, user, options.fetchImpl ?? fetch);
  if (!raw) {
    throw new Error("el proveedor LLM no devolvió respuesta (clave, cuota o red)");
  }
  return { snapshot, raw };
}

export async function generateAiSuggestions(
  db: Db,
  options: { fetchImpl?: typeof fetch; log?: (message: string) => void } = {},
): Promise<GenerateResult> {
  const config = suggestConfig();
  if (!config) return { configured: false, created: 0, rejected: 0, skippedPending: 0 };

  const log = options.log ?? (() => {});
  const { snapshot, raw } = await fetchSnapshotAndRaw(db, config, {
    fetchImpl: options.fetchImpl,
    log,
  });
  const { suggestions, rejected } = parseSuggestions(raw, snapshot);
  const { created, skippedPending } = await persistFreshSuggestions(db, suggestions);
  log(`[ai-suggestions] ${created} nuevas (${rejected} rechazadas, ${skippedPending} duplicadas)`);
  return { configured: true, created, rejected, skippedPending };
}

// ── Aplicar / descartar (solo desde el panel, con sesión) ───────────────────

type FieldUpdate = { target: string; targetId: number; field: string; value: string };

// Drizzle no puede tipar un `set` con columna dinámica; los campos pasan por
// ALLOWED_TARGETS antes de llegar aquí, así que el cast es seguro.
async function updateField(tx: DbLike, update: FieldUpdate): Promise<void> {
  const patch: Record<string, unknown> = { [update.field]: update.value };
  if (TIMESTAMPED_TARGETS.has(update.target)) {
    patch.updatedAt = new Date();
  }
  if (update.target === "settings") {
    await tx
      .update(t.settings as never)
      .set(patch as never)
      .where(eq(t.settings.id, 1));
    return;
  }
  const table = SOFT_TABLES[update.target];
  if (!table) throw new Error(`target no soportado: ${update.target}`);
  await tx
    .update(table as never)
    .set(patch as never)
    .where(eq(table.id, update.targetId));
}

function pickStringField(rows: Array<Record<string, unknown>>, field: string): string | null {
  const value = rows[0]?.[field];
  return typeof value === "string" ? value : null;
}

async function readField(
  tx: DbLike,
  target: string,
  targetId: number,
  field: string,
): Promise<string | null> {
  if (target === "settings") {
    const rows = await tx.select().from(t.settings).where(eq(t.settings.id, 1)).limit(1);
    return pickStringField(rows as unknown as Array<Record<string, unknown>>, field);
  }
  const table = SOFT_TABLES[target];
  if (!table) return null;
  const rows = await tx
    .select()
    .from(table)
    .where(and(eq(table.id, targetId), isNull(table.deletedAt)))
    .limit(1);
  return pickStringField(rows as unknown as Array<Record<string, unknown>>, field);
}

async function markResolved(
  tx: DbLike,
  id: number,
  status: SuggestionStatus,
  resolvedBy: string,
): Promise<void> {
  await tx
    .update(t.aiSuggestions)
    .set({ status, resolvedAt: new Date(), resolvedBy })
    .where(eq(t.aiSuggestions.id, id));
}

export type ApplyResult =
  | { ok: true; before: string; after: string; target: string; field: string; title: string }
  | { ok: false; reason: "not_found" | "not_pending" | "invalid" | "stale" };

function validatePendingSuggestion(row: AiSuggestionRow | undefined): ApplyResult | null {
  if (!row) return { ok: false, reason: "not_found" };
  if (row.status !== "pending") return { ok: false, reason: "not_pending" };
  if (!isAllowedField(row.target, row.field)) return { ok: false, reason: "invalid" };
  return null;
}

async function applyVerifiedSuggestion(
  tx: DbLike,
  row: AiSuggestionRow,
  resolvedBy: string,
): Promise<ApplyResult> {
  const before = await readField(tx, row.target, row.targetId, row.field);
  if (before === null) return { ok: false, reason: "invalid" };
  // Anti-drift: si el campo cambió desde que se generó la sugerencia, no la aplicamos a ciegas.
  if (truncateForSnapshot(before.trim()) !== row.currentValue.trim()) {
    await markResolved(tx, row.id, "stale", resolvedBy);
    return { ok: false, reason: "stale" };
  }

  await updateField(tx, {
    target: row.target,
    targetId: row.targetId,
    field: row.field,
    value: row.suggestedValue,
  });
  await markResolved(tx, row.id, "applied", resolvedBy);
  return {
    ok: true,
    before: before.trim(),
    after: row.suggestedValue,
    target: row.target,
    field: row.field,
    title: row.title,
  };
}

export async function applySuggestion(
  db: Db,
  id: number,
  resolvedBy: string,
): Promise<ApplyResult> {
  return db.transaction(async (tx) => {
    const [row] = await tx
      .select()
      .from(t.aiSuggestions)
      .where(eq(t.aiSuggestions.id, id))
      .limit(1);
    const invalid = validatePendingSuggestion(row);
    if (invalid) return invalid;
    return applyVerifiedSuggestion(tx, row, resolvedBy);
  });
}

export type RejectResult =
  | { ok: true; target: string; field: string; title: string }
  | { ok: false; reason: "not_found" | "not_pending" };

export async function rejectSuggestion(
  db: Db,
  id: number,
  resolvedBy: string,
): Promise<RejectResult> {
  const [row] = await db.select().from(t.aiSuggestions).where(eq(t.aiSuggestions.id, id)).limit(1);
  if (!row) return { ok: false, reason: "not_found" };
  if (row.status !== "pending") return { ok: false, reason: "not_pending" };
  await db
    .update(t.aiSuggestions)
    .set({ status: "rejected", resolvedAt: new Date(), resolvedBy })
    .where(eq(t.aiSuggestions.id, id));
  return { ok: true, target: row.target, field: row.field, title: row.title };
}

// ── Lectura para el panel ───────────────────────────────────────────────────

export async function listSuggestions(
  db: Db,
  options: { status?: SuggestionStatus; limit?: number } = {},
): Promise<AiSuggestionRow[]> {
  const status = options.status ?? "pending";
  const limit = Math.min(Math.max(options.limit ?? 50, 1), 100);
  return db
    .select()
    .from(t.aiSuggestions)
    .where(eq(t.aiSuggestions.status, status))
    .orderBy(desc(t.aiSuggestions.createdAt), desc(t.aiSuggestions.id))
    .limit(limit);
}

export async function countPendingSuggestions(db: Db): Promise<number> {
  const [row] = await db
    .select({ value: count() })
    .from(t.aiSuggestions)
    .where(eq(t.aiSuggestions.status, "pending"));
  return row?.value ?? 0;
}
