import type { NextRequest } from "next/server";
import { isBotUserAgent } from "@/lib/analytics/detect";
import { feedbackContext, feedbackSchema } from "@/lib/assistant/feedback";
import { clientIp, consumeRateLimit, rateLimitKey } from "@/lib/rate-limit";
import { isSameOrigin } from "@/lib/request-origin";

export const runtime = "nodejs";

const MAX_PAYLOAD_BYTES = 8 * 1024;
const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });

function perimeter(request: NextRequest): Response | null {
  const ua = request.headers.get("user-agent") ?? "";
  if (!isSameOrigin(request)) return json(403, { error: "forbidden" });
  if (isBotUserAgent(ua)) return new Response(null, { status: 204 });
  return null;
}

async function rateLimited(headers: Headers): Promise<Response | null> {
  try {
    const allowed = await consumeRateLimit(
      rateLimitKey("assistant-feedback", clientIp(headers)),
      30,
      60_000,
    );
    return allowed ? null : json(429, { error: "rate_limited" });
  } catch (error) {
    console.error(
      "[assistant-feedback] rate-limit no disponible",
      error instanceof Error ? error.name : "error",
    );
    return null;
  }
}

async function reportFeedback(feedback: ReturnType<typeof feedbackSchema.parse>): Promise<void> {
  const context = feedbackContext(feedback);
  if (process.env.NEXT_PUBLIC_SENTRY_DSN) {
    const Sentry = await import("@sentry/nextjs");
    Sentry.withScope((scope) => {
      scope.setTags({ "assistant.rating": context.rating, "assistant.mode": context.mode });
      scope.setContext("assistant", context);
      Sentry.captureMessage(`[assistant] feedback ${context.rating}`, "info");
    });
    return;
  }
  console.info(JSON.stringify({ level: "info", msg: "assistant feedback", ...context }));
}

export async function POST(request: NextRequest) {
  const perimeterResponse = perimeter(request);
  if (perimeterResponse) return perimeterResponse;
  const limitResponse = await rateLimited(request.headers);
  if (limitResponse) return limitResponse;

  const raw = await request.text();
  if (new TextEncoder().encode(raw).byteLength > MAX_PAYLOAD_BYTES)
    return json(413, { error: "too_large" });
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return json(400, { error: "invalid_json" });
  }
  const result = feedbackSchema.safeParse(parsed);
  if (!result.success) return json(400, { error: "invalid_payload" });

  try {
    await reportFeedback(result.data);
  } catch (error) {
    // El feedback es telemetría: nunca rompe la experiencia.
    console.error(
      "[assistant-feedback] no se pudo reportar",
      error instanceof Error ? error.name : "error",
    );
  }
  return json(200, { ok: true });
}
