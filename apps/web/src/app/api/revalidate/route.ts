import { revalidateTag } from "next/cache";
import { parseRevalidatePayload, verifyRevalidateSignature } from "@/lib/revalidate-core";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Webhook interno admin → web: expira etiquetas del Data Cache de Next tras
 * una mutación en el panel. Sin sesión de usuario; la defensa es el HMAC
 * (`x-revalidate-signature` = HMAC-SHA256 hex del cuerpo crudo con
 * `CACHE_REVALIDATE_SECRET`, compartido con el panel) comparación en tiempo
 * constante. Sin el secreto configurado responde 503 (desactivado explícito).
 */
function json(status: number, body: Record<string, unknown>): Response {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

async function validateRevalidateRequest(
  request: Request,
): Promise<{ ok: true; tags: string[] } | { ok: false; response: Response }> {
  const secret = process.env.CACHE_REVALIDATE_SECRET;
  if (!secret) return { ok: false, response: json(503, { error: "revalidate_disabled" }) };

  const raw = await request.text();
  const signature = request.headers.get("x-revalidate-signature") ?? "";
  if (!verifyRevalidateSignature(secret, raw, signature)) {
    return { ok: false, response: json(401, { error: "invalid_signature" }) };
  }

  const payload = parseRevalidatePayload(raw);
  if (!payload) return { ok: false, response: json(400, { error: "invalid_payload" }) };
  return { ok: true, tags: payload.tags };
}

export async function POST(request: Request) {
  const result = await validateRevalidateRequest(request);
  if (!result.ok) return result.response;

  for (const tag of result.tags) revalidateTag(tag, "max");
  console.log(
    JSON.stringify({ level: "info", msg: "data-cache revalidado por webhook", tags: result.tags }),
  );
  return json(200, { revalidated: true, tags: result.tags });
}
