"use server";

import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { messages } from "@/db/schema";
import { requireAdminSession } from "@/lib/admin-session";
import {
  askPanel,
  assistMessage,
  type DashboardFacts,
  type DashboardSummaryOutcome,
  type ImproveTextOutcome,
  improveText,
  MAX_FIELD_CHARS,
  MAX_QUESTION_CHARS,
  type MessageAssistOutcome,
  type PanelActivity,
  type PanelAnswerOutcome,
  summarizeDashboard,
} from "@/lib/assistant/admin-ai";
import { audit } from "@/lib/audit";
import {
  adminAuditLog,
  adminDashboardStats,
  adminDraftCounts,
  adminPendingSuggestionCount,
  adminPurchaseStats,
  adminSeoAuditReport,
  adminTrashCount,
} from "@/lib/data";
import { messageIdSchema } from "@/lib/validation";

/**
 * Acciones de la IA integrada del panel. Solo proponen texto: nunca envían
 * correos ni modifican contenido. Exigen sesión de administrador.
 */

/** Resume un mensaje de contacto y propone un borrador de respuesta. */
export async function assistMessageAction(rawId: number): Promise<MessageAssistOutcome> {
  const user = await requireAdminSession();
  const parsed = messageIdSchema.safeParse(rawId);
  if (!parsed.success) return { ok: false, error: "invalid" };

  const db = await getDb();
  const row = (
    await db
      .select({ body: messages.body })
      .from(messages)
      .where(eq(messages.id, parsed.data))
      .limit(1)
  )[0];
  if (!row) return { ok: false, error: "invalid" };

  const outcome = await assistMessage(row.body);
  // Auditoría sin contenido: solo qué mensaje y cómo terminó.
  await audit({
    userEmail: user.email,
    action: "pidió resumen y borrador con IA",
    entity: "mensaje",
    detail: `#${parsed.data}`,
    event: outcome.ok ? "ai.message_assist" : "ai.message_assist_error",
  });
  return outcome;
}

/** Una fuente opcional (ventas, SEO) que puede fallar sin invalidar el resto. */
async function optional<T>(load: () => Promise<T>): Promise<T | null> {
  try {
    return await load();
  } catch {
    return null;
  }
}

type SalesStats = Awaited<ReturnType<typeof adminPurchaseStats>>;
type SeoReport = Awaited<ReturnType<typeof adminSeoAuditReport>>;

const NO_SALES: SalesStats = { approved: 0, pending: 0, revenueClp: 0, monthRevenueClp: 0 };

function salesFacts(sales: SalesStats | null) {
  const { approved, pending, monthRevenueClp } = sales ?? NO_SALES;
  return { approvedSales: approved, pendingSales: pending, monthRevenueClp };
}

function seoFacts(seo: SeoReport | null) {
  return { seoScore: seo?.score ?? null, seoCritical: seo?.summary.critical ?? null };
}

async function collectDashboardFacts(): Promise<DashboardFacts> {
  const [stats, drafts, pendingSuggestions, trashItems, sales, seo] = await Promise.all([
    adminDashboardStats(),
    adminDraftCounts(),
    adminPendingSuggestionCount(),
    adminTrashCount(),
    optional(adminPurchaseStats),
    optional(adminSeoAuditReport),
  ]);
  return {
    unreadMessages: stats.unreadMessages,
    totalMessages: stats.messages,
    pendingSuggestions,
    draftItems: drafts.projects + drafts.courses + drafts.templates,
    trashItems,
    ...salesFacts(sales),
    ...seoFacts(seo),
  };
}

/** Resume el estado del panel a partir de cifras agregadas (sin PII). */
export async function summarizeDashboardAction(): Promise<DashboardSummaryOutcome> {
  const user = await requireAdminSession();
  const outcome = await summarizeDashboard(await collectDashboardFacts());
  await audit({
    userEmail: user.email,
    action: "pidió resumen del dashboard con IA",
    entity: "dashboard",
    event: outcome.ok ? "ai.dashboard_summary" : "ai.dashboard_summary_error",
  });
  return outcome;
}

const improveFieldSchema = z.object({
  label: z.string().trim().min(1).max(80),
  value: z.string().max(MAX_FIELD_CHARS),
});

/** Propone una versión mejorada de un campo; el usuario decide si la aplica y guarda. */
export async function improveFieldAction(input: {
  label: string;
  value: string;
}): Promise<ImproveTextOutcome> {
  const user = await requireAdminSession();
  const parsed = improveFieldSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "empty" };

  const outcome = await improveText(parsed.data.label, parsed.data.value);
  // Auditoría sin contenido: solo qué campo y cómo terminó.
  await audit({
    userEmail: user.email,
    action: "pidió mejorar un campo con IA",
    entity: "formulario",
    detail: parsed.data.label,
    event: outcome.ok ? "ai.field_improve" : "ai.field_improve_error",
  });
  return outcome;
}

const questionSchema = z.string().trim().min(1).max(MAX_QUESTION_CHARS);
const ACTIVITY_LIMIT = 15;

async function recentActivity(): Promise<PanelActivity[]> {
  const { rows } = await adminAuditLog({ page: 1 });
  return rows.slice(0, ACTIVITY_LIMIT).map((row) => ({
    action: row.action,
    entity: row.entity,
    at: row.createdAt.toISOString(),
  }));
}

/** Responde una pregunta sobre el panel (solo lectura; sin acciones ni PII). */
export async function askPanelAction(question: string): Promise<PanelAnswerOutcome> {
  const user = await requireAdminSession();
  const parsed = questionSchema.safeParse(question);
  if (!parsed.success) return { ok: false, error: "empty" };

  const [facts, activity] = await Promise.all([collectDashboardFacts(), recentActivity()]);
  const outcome = await askPanel(parsed.data, facts, activity);
  // Auditoría sin contenido: la pregunta puede ser sensible, solo se guarda su largo.
  await audit({
    userEmail: user.email,
    action: "consultó al asistente del panel",
    entity: "dashboard",
    detail: `${parsed.data.length} caracteres`,
    event: outcome.ok ? "ai.panel_question" : "ai.panel_question_error",
  });
  return outcome;
}
