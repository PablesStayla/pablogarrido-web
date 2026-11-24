"use server";

import { eq, lt, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getDb } from "@/db";
import { rateLimits, users } from "@/db/schema";
import { requireAdminSession } from "@/lib/admin-session";
import { reindexAssistant } from "@/lib/assistant/reindex";
import { audit } from "@/lib/audit";
import { createSessionToken, SESSION_COOKIE, sessionCookieOptions } from "@/lib/auth";
import { purgeOldAnalyticsEvents } from "@/lib/purge-analytics";
import { WEB_CACHE_TAGS } from "@/lib/revalidate-core";
import { updateTagsWithWebhook } from "@/lib/revalidate-web";

const ALLOWED_RETURN_PATHS = new Set(["/admin/sistema", "/admin/ajustes", "/admin"]);
const RATE_LIMIT_RETENTION_MS = 24 * 60 * 60 * 1000;

function safeReturnPath(formData?: FormData): string {
  const raw = formData?.get("from");
  if (typeof raw === "string" && ALLOWED_RETURN_PATHS.has(raw)) return raw;
  return "/admin/sistema";
}

/** Invalida todos los tags públicos localmente y vía webhook firmado hacia apps/web. */
export async function revalidateAllWebTags(formData?: FormData): Promise<void> {
  const user = await requireAdminSession();
  const returnTo = safeReturnPath(formData);
  await updateTagsWithWebhook(...WEB_CACHE_TAGS);
  await audit({
    userEmail: user.email,
    action: "invalidó caché",
    entity: "sistema",
    detail: `${WEB_CACHE_TAGS.length} etiquetas`,
    event: "system.revalidate_cache",
  });
  revalidatePath("/admin/sistema");
  redirect(`${returnTo}?revalidated=1`);
}

/** Reindexa manualmente el corpus RAG del asistente IA desde el contenido publicado en BD. */
export async function triggerAssistantReindex(): Promise<void> {
  const user = await requireAdminSession();
  if (!process.env.LLM_API_KEY?.trim()) {
    redirect("/admin/sistema?error=llm-disabled");
  }

  let chunks = 0;
  try {
    const result = await reindexAssistant(await getDb(), { source: "db" });
    chunks = result.chunks;
  } catch {
    redirect("/admin/sistema?error=reindex-failed");
  }

  await audit({
    userEmail: user.email,
    action: "reindexó RAG",
    entity: "sistema",
    detail: `${chunks} fragmentos`,
    event: "system.reindex_assistant",
    after: { chunks },
  });
  revalidatePath("/admin/sistema");
  redirect(`/admin/sistema?reindexed=${chunks}`);
}

/** Ejecuta manualmente la purga de eventos de analítica con más de 90 días. */
export async function triggerAnalyticsPurge(): Promise<void> {
  const user = await requireAdminSession();
  const removed = await purgeOldAnalyticsEvents();
  await audit({
    userEmail: user.email,
    action: "purgó analítica",
    entity: "sistema",
    detail: `${removed} eventos`,
    event: "system.purge_analytics",
    after: { removed },
  });
  revalidatePath("/admin/sistema");
  revalidatePath("/admin/analitica");
  redirect(`/admin/sistema?analyticsPurged=${removed}`);
}

/** Elimina ventanas antiguas (>24 h) de la tabla rate_limits en PostgreSQL. */
export async function purgeExpiredRateLimits(): Promise<void> {
  const user = await requireAdminSession();
  const db = await getDb();
  const cutoff = Date.now() - RATE_LIMIT_RETENTION_MS;
  const deleted = await db
    .delete(rateLimits)
    .where(lt(rateLimits.windowStart, cutoff))
    .returning({ key: rateLimits.key });

  await audit({
    userEmail: user.email,
    action: "limpió rate-limit",
    entity: "sistema",
    detail: `${deleted.length} ventanas`,
    event: "system.purge_rate_limits",
    after: { removed: deleted.length },
  });
  revalidatePath("/admin/sistema");
  redirect(`/admin/sistema?rateLimitsPurged=${deleted.length}`);
}

/**
 * Invalida inmediatamente todas las sesiones abiertas en otros dispositivos
 * incrementando `session_epoch` y renovando solo la cookie actual.
 */
export async function revokeAllAdminSessions(formData?: FormData): Promise<void> {
  const user = await requireAdminSession();
  const returnTo = safeReturnPath(formData);
  const db = await getDb();
  const [updated] = await db
    .update(users)
    .set({ sessionEpoch: sql`${users.sessionEpoch} + 1` })
    .where(eq(users.email, user.email))
    .returning({ epoch: users.sessionEpoch, name: users.name });

  if (updated) {
    const token = await createSessionToken({
      email: user.email,
      name: updated.name,
      epoch: updated.epoch,
    });
    const store = await cookies();
    store.set(SESSION_COOKIE, token, sessionCookieOptions);
  }

  await audit({
    userEmail: user.email,
    action: "revocó sesiones",
    entity: "sesión",
    detail: "otros dispositivos",
    event: "auth.revoke_all_sessions",
  });
  revalidatePath("/admin/sistema");
  revalidatePath("/admin/ajustes");
  redirect(`${returnTo}?sessionsRevoked=1`);
}
