import { timingSafeEqual } from "node:crypto";
import { purgeOldAnalyticsEvents } from "@/lib/purge-analytics";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Cron diario (apps/admin/vercel.json): purga analytics_events con más de 90
 * días. Vercel adjunta `Authorization: Bearer $CRON_SECRET` cuando la variable
 * CRON_SECRET existe en el proyecto; sin ella el endpoint responde 503 y no
 * expone nada. El proxy del panel (/admin/:path*) no cubre /api: la defensa
 * aquí es el secreto, comparado en tiempo constante.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    return Response.json({ error: "cron no configurado" }, { status: 503 });
  }
  const authorization = request.headers.get("authorization") ?? "";
  const expected = Buffer.from(`Bearer ${secret}`);
  const actual = Buffer.from(authorization);
  const authorized = actual.length === expected.length && timingSafeEqual(actual, expected);
  if (!authorized) {
    return Response.json({ error: "no autorizado" }, { status: 401 });
  }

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
