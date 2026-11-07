import { lt } from "drizzle-orm";
import { type Db, getDb } from "@/db";
import { analyticsEvents } from "@/db/schema";

export const ANALYTICS_RETENTION_DAYS = 90;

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
  const cutoff = Date.now() - retentionDays * 24 * 60 * 60 * 1000;
  const deleted = await database
    .delete(analyticsEvents)
    .where(lt(analyticsEvents.createdAt, cutoff))
    .returning({ id: analyticsEvents.id });
  return deleted.length;
}
