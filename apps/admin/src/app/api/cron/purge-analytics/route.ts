import { verifyCronRequest } from "@/lib/cron-auth";
import {
  purgeOldAnalyticsEvents,
  purgeOldMessages,
  purgeOldPaymentEvents,
} from "@/lib/purge-analytics";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Cron diario (apps/admin/vercel.json): purga analytics_events (>90 días),
 * messages (>730 días) y payment_events (>180 días).
 */
export async function GET(request: Request) {
  const denied = verifyCronRequest(request);
  if (denied) return denied;

  try {
    const [deleted, messagesDeleted, paymentEventsDeleted] = await Promise.all([
      purgeOldAnalyticsEvents(),
      purgeOldMessages(),
      purgeOldPaymentEvents(),
    ]);
    console.log(
      JSON.stringify({
        level: "info",
        msg: "retention purge complete",
        deleted,
        messagesDeleted,
        paymentEventsDeleted,
      }),
    );
    return Response.json({ ok: true, deleted, messagesDeleted, paymentEventsDeleted });
  } catch (error) {
    console.error(
      JSON.stringify({ level: "error", msg: "retention purge failed", err: String(error) }),
    );
    return Response.json({ error: "purga fallida" }, { status: 500 });
  }
}
