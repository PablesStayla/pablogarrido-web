import { timingSafeEqual } from "node:crypto";

/**
 * Defensa compartida para endpoints `/api/cron/*` del panel administrativo.
 * Vercel adjunta `Authorization: Bearer $CRON_SECRET`; sin el secreto
 * configurado responde 503 y ante token inválido responde 401 tras
 * comparación en tiempo constante.
 */
export function verifyCronRequest(request: Request): Response | null {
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
  return null;
}
