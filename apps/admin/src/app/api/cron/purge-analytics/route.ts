import { verifyCronRequest } from "@/lib/cron-auth";
import { purgeOldAnalyticsEvents } from "@/lib/purge-analytics";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Cron diario (apps/admin/vercel.json): purga analytics_events con más de 90 días.
 */
export async function GET(request: Request) {
  const denied = verifyCronRequest(request);
  if (denied) return denied;

  try {
    const deleted = await purgeOldAnalyticsEvents();
    console.log(JSON.stringify({ level: "info", msg: "analytics purge complete", deleted }));
    return Response.json({ ok: true, deleted });
  } catch (error) {
    console.error(
      JSON.stringify({ level: "error", msg: "analytics purge failed", err: String(error) }),
    );
    return Response.json({ error: "purga fallida" }, { status: 500 });
  }
}
