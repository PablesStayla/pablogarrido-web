import { lt } from "drizzle-orm";
import { type Db, getDb } from "@/db";
import { analyticsEvents, messages, paymentEvents } from "@/db/schema";

export const ANALYTICS_RETENTION_DAYS = 90;
export const MESSAGES_RETENTION_DAYS = 730;
export const PAYMENT_EVENTS_RETENTION_DAYS = 180;

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * Purga perezosa de analytics_events más allá del período de retención
 * (90 días). Los eventos son anónimos, pero crecer sin límite degrada los
 * índices y el costo de la base. Invocada por el cron del panel
 * (/api/cron/purge-analytics) y probada contra PostgreSQL local.
 */
export async function purgeOldAnalyticsEvents(
  retentionDays: number = ANALYTICS_RETENTION_DAYS,
  db?: Db,
): Promise<number> {
  const database = db ?? (await getDb());
  const cutoff = Date.now() - retentionDays * MS_PER_DAY;
  const deleted = await database
    .delete(analyticsEvents)
    .where(lt(analyticsEvents.createdAt, cutoff))
    .returning({ id: analyticsEvents.id });
  return deleted.length;
}

/**
 * Purga mensajes de contacto antiguos (PII directa) tras 24 meses (730 días),
 * alineado con `/privacidad` y `docs/privacidad-pii.md`.
 */
export async function purgeOldMessages(
  retentionDays: number = MESSAGES_RETENTION_DAYS,
  db?: Db,
): Promise<number> {
  const database = db ?? (await getDb());
  const cutoff = new Date(Date.now() - retentionDays * MS_PER_DAY);
  const deleted = await database
    .delete(messages)
    .where(lt(messages.createdAt, cutoff))
    .returning({ id: messages.id });
  return deleted.length;
}

/**
 * Purga bitácora de webhooks de Mercado Pago (`payment_events`) tras 180 días
 * para no acumular payloads externos indefinidamente.
 */
export async function purgeOldPaymentEvents(
  retentionDays: number = PAYMENT_EVENTS_RETENTION_DAYS,
  db?: Db,
): Promise<number> {
  const database = db ?? (await getDb());
  const cutoff = new Date(Date.now() - retentionDays * MS_PER_DAY);
  const deleted = await database
    .delete(paymentEvents)
    .where(lt(paymentEvents.receivedAt, cutoff))
    .returning({ id: paymentEvents.id });
  return deleted.length;
}
