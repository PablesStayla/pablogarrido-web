"use server";

import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { messages } from "@/db/schema";
import { requireAdminSession } from "@/lib/admin-session";
import {
  assistMessage,
  type DashboardFacts,
  type DashboardSummaryOutcome,
  type MessageAssistOutcome,
  summarizeDashboard,
} from "@/lib/assistant/admin-ai";
import { audit } from "@/lib/audit";
import {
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
