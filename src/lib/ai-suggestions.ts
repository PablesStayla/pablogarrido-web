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

// ── Snapshot de contenido publicado ──────────────────────────────────────────

export async function collectContentSnapshot(db: Db): Promise<ContentSnapshot> {
  const entries: ContentSnapshot = [];
  const push = (target: string, targetId: number, field: string, value: unknown) => {
    if (typeof value !== "string" || !value.trim()) return;
    if (entries.length >= MAX_SNAPSHOT_ENTRIES) return;
    entries.push({ target, targetId, field, value: truncateForSnapshot(value.trim()) });
  };

  const settings = (
    await db.select().from(t.settings).where(eq(t.settings.id, 1)).limit(1)
  )[0] as unknown as Record<string, unknown> | undefined;
  if (settings) {
    for (const field of ALLOWED_TARGETS.settings) push("settings", 1, field, settings[field]);
  }

  const tableRows: Array<{
    target: string;
    fields: readonly string[];
    rows: Array<Record<string, unknown>>;
  }> = [
    {
      target: "projects",
      fields: ALLOWED_TARGETS.projects,
      rows: (await db
        .select()
        .from(t.projects)
        .where(isNull(t.projects.deletedAt))
        .orderBy(asc(t.projects.sortOrder), asc(t.projects.id))
        .limit(40)) as unknown as Array<Record<string, unknown>>,
    },
    {
      target: "courses",
      fields: ALLOWED_TARGETS.courses,
      rows: (await db
        .select()
        .from(t.courses)
        .where(and(eq(t.courses.status, "published"), isNull(t.courses.deletedAt)))
        .orderBy(asc(t.courses.sortOrder), asc(t.courses.id))
        .limit(40)) as unknown as Array<Record<string, unknown>>,
    },
    {
      target: "templates",
      fields: ALLOWED_TARGETS.templates,
      rows: (await db
        .select()
        .from(t.templates)
        .where(and(eq(t.templates.status, "published"), isNull(t.templates.deletedAt)))
        .orderBy(asc(t.templates.sortOrder), asc(t.templates.id))
        .limit(40)) as unknown as Array<Record<string, unknown>>,
    },
    {
      target: "experience",
      fields: ALLOWED_TARGETS.experience,
      rows: (await db
        .select()
        .from(t.experience)
        .where(isNull(t.experience.deletedAt))
        .orderBy(asc(t.experience.sortOrder), asc(t.experience.id))
        .limit(40)) as unknown as Array<Record<string, unknown>>,
    },
    {
      target: "education",
      fields: ALLOWED_TARGETS.education,
      rows: (await db
        .select()
        .from(t.education)
        .where(isNull(t.education.deletedAt))
        .orderBy(asc(t.education.sortOrder), asc(t.education.id))
        .limit(40)) as unknown as Array<Record<string, unknown>>,
    },
    {
      target: "certifications",
      fields: ALLOWED_TARGETS.certifications,
      rows: (await db
        .select()
        .from(t.certifications)
        .where(isNull(t.certifications.deletedAt))
        .orderBy(asc(t.certifications.sortOrder), asc(t.certifications.id))
        .limit(60)) as unknown as Array<Record<string, unknown>>,
    },
    {
      target: "skills",
      fields: ALLOWED_TARGETS.skills,
      rows: (await db
        .select()
        .from(t.skills)
        .where(isNull(t.skills.deletedAt))
        .orderBy(asc(t.skills.sortOrder), asc(t.skills.id))
        .limit(60)) as unknown as Array<Record<string, unknown>>,
    },
    {
      target: "languages",
      fields: ALLOWED_TARGETS.languages,
      rows: (await db
        .select()
        .from(t.languages)
        .where(isNull(t.languages.deletedAt))
        .orderBy(asc(t.languages.sortOrder), asc(t.languages.id))
        .limit(20)) as unknown as Array<Record<string, unknown>>,
    },
  ];

  for (const { target, fields, rows } of tableRows) {
    for (const row of rows) {
      for (const field of fields) push(target, Number(row.id), field, row[field]);
    }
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

export async function generateAiSuggestions(
  db: Db,
  options: { fetchImpl?: typeof fetch; log?: (message: string) => void } = {},
): Promise<GenerateResult> {
  const config = suggestConfig();
  if (!config) return { configured: false, created: 0, rejected: 0, skippedPending: 0 };

  const snapshot = await collectContentSnapshot(db);
  if (snapshot.length === 0) {
    throw new Error("snapshot de contenido vacío — abortar generación");
  }
  const log = options.log ?? (() => {});
  log(`[ai-suggestions] snapshot: ${snapshot.length} campos`);

  const { system, user } = buildSuggestionPrompt(snapshot);
  const raw = await suggestChatComplete(config, system, user, options.fetchImpl ?? fetch);
  if (!raw) {
    throw new Error("el proveedor LLM no devolvió respuesta (clave, cuota o red)");
  }
  const { suggestions, rejected } = parseSuggestions(raw, snapshot);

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
  const existingKeys = new Set(existing.map(pendingKey));

  const fresh = suggestions.filter((suggestion) => !existingKeys.has(pendingKey(suggestion)));
  if (fresh.length > 0) {
    await db.insert(t.aiSuggestions).values(fresh);
  }
  log(
    `[ai-suggestions] ${fresh.length} nuevas (${rejected} rechazadas, ${suggestions.length - fresh.length} duplicadas)`,
  );
  return {
    configured: true,
    created: fresh.length,
    rejected,
    skippedPending: suggestions.length - fresh.length,
  };
}

// ── Aplicar / descartar (solo desde el panel, con sesión) ───────────────────

// Drizzle no puede tipar un `set` con columna dinámica; los campos pasan por
// ALLOWED_TARGETS antes de llegar aquí, así que el cast es seguro.
async function updateField(
  tx: DbLike,
  target: string,
  targetId: number,
  field: string,
  value: string,
): Promise<void> {
  const now = new Date();
  const patch: Record<string, unknown> = { [field]: value };
  if (
    target === "settings" ||
    target === "projects" ||
    target === "courses" ||
    target === "templates"
  ) {
    patch.updatedAt = now;
  }
  switch (target) {
    case "settings":
      await tx
        .update(t.settings as never)
        .set(patch as never)
        .where(eq(t.settings.id, 1));
      return;
    case "projects":
      await tx
        .update(t.projects as never)
        .set(patch as never)
        .where(eq(t.projects.id, targetId));
      return;
    case "courses":
      await tx
        .update(t.courses as never)
        .set(patch as never)
        .where(eq(t.courses.id, targetId));
      return;
    case "templates":
      await tx
        .update(t.templates as never)
        .set(patch as never)
        .where(eq(t.templates.id, targetId));
      return;
    case "experience":
      await tx
        .update(t.experience as never)
        .set(patch as never)
        .where(eq(t.experience.id, targetId));
      return;
    case "education":
      await tx
        .update(t.education as never)
        .set(patch as never)
        .where(eq(t.education.id, targetId));
      return;
    case "certifications":
      await tx
        .update(t.certifications as never)
        .set(patch as never)
        .where(eq(t.certifications.id, targetId));
      return;
    case "skills":
      await tx
        .update(t.skills as never)
        .set(patch as never)
        .where(eq(t.skills.id, targetId));
      return;
    case "languages":
      await tx
        .update(t.languages as never)
        .set(patch as never)
        .where(eq(t.languages.id, targetId));
      return;
    default:
      throw new Error(`target no soportado: ${target}`);
  }
}

async function readField(
  tx: DbLike,
  target: string,
  targetId: number,
  field: string,
): Promise<string | null> {
  const rowOf = <T extends Record<string, unknown>>(rows: T[] | undefined): T | undefined =>
    rows?.[0];
  const pick = (rows: Array<Record<string, unknown>> | undefined): string | null => {
    const value = rowOf(rows)?.[field];
    return typeof value === "string" ? value : null;
  };
  switch (target) {
    case "settings":
      return pick(await tx.select().from(t.settings).where(eq(t.settings.id, 1)).limit(1));
    case "projects":
      return pick(
        await tx
          .select()
          .from(t.projects)
          .where(and(eq(t.projects.id, targetId), isNull(t.projects.deletedAt)))
          .limit(1),
      );
    case "courses":
      return pick(
        await tx
          .select()
          .from(t.courses)
          .where(and(eq(t.courses.id, targetId), isNull(t.courses.deletedAt)))
          .limit(1),
      );
    case "templates":
      return pick(
        await tx
          .select()
          .from(t.templates)
          .where(and(eq(t.templates.id, targetId), isNull(t.templates.deletedAt)))
          .limit(1),
      );
    case "experience":
      return pick(
        await tx
          .select()
          .from(t.experience)
          .where(and(eq(t.experience.id, targetId), isNull(t.experience.deletedAt)))
          .limit(1),
      );
    case "education":
      return pick(
        await tx
          .select()
          .from(t.education)
          .where(and(eq(t.education.id, targetId), isNull(t.education.deletedAt)))
          .limit(1),
      );
    case "certifications":
      return pick(
        await tx
          .select()
          .from(t.certifications)
          .where(and(eq(t.certifications.id, targetId), isNull(t.certifications.deletedAt)))
          .limit(1),
      );
    case "skills":
      return pick(
        await tx
          .select()
          .from(t.skills)
          .where(and(eq(t.skills.id, targetId), isNull(t.skills.deletedAt)))
          .limit(1),
      );
    case "languages":
      return pick(
        await tx
          .select()
          .from(t.languages)
          .where(and(eq(t.languages.id, targetId), isNull(t.languages.deletedAt)))
          .limit(1),
      );
    default:
      return null;
  }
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
    if (!row) return { ok: false, reason: "not_found" } as const;
    if (row.status !== "pending") return { ok: false, reason: "not_pending" } as const;
    if (!isAllowedField(row.target, row.field)) return { ok: false, reason: "invalid" } as const;

    const before = await readField(tx, row.target, row.targetId, row.field);
    if (before === null) return { ok: false, reason: "invalid" } as const;
    // Anti-drift: si el campo cambió desde que se generó la sugerencia, no la aplicamos a ciegas.
    if (truncateForSnapshot(before.trim()) !== row.currentValue.trim()) {
      await markResolved(tx, id, "stale", resolvedBy);
      return { ok: false, reason: "stale" } as const;
    }

    await updateField(tx, row.target, row.targetId, row.field, row.suggestedValue);
    await markResolved(tx, id, "applied", resolvedBy);
    return {
      ok: true,
      before: before.trim(),
      after: row.suggestedValue,
      target: row.target,
      field: row.field,
      title: row.title,
    } as const;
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
