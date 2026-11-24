import { after, type NextRequest } from "next/server";
import { isBotUserAgent } from "@/lib/analytics/detect";
import { feedbackContext, feedbackSchema } from "@/lib/assistant/feedback";
import { recordAssistantEvent } from "@/lib/assistant/telemetry";
import { isUnconfiguredDatabaseError } from "@/lib/fallback-content";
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

function logRateLimitFailure(error: unknown): void {
  if (isUnconfiguredDatabaseError(error)) return;
  console.error(
    "[assistant-feedback] rate-limit no disponible",
    error instanceof Error ? error.name : "error",
  );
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
    logRateLimitFailure(error);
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

function scheduleFeedbackMetric(rating: "up" | "down", page?: string | null): void {
  const task = () => recordAssistantEvent("assistant_feedback", rating, page);
  try {
    after(task);
  } catch {
    void task();
  }
}

async function parseFeedbackBody(
  request: NextRequest,
): Promise<{ data?: ReturnType<typeof feedbackSchema.parse>; error?: Response }> {
  const raw = await request.text();
  if (new TextEncoder().encode(raw).byteLength > MAX_PAYLOAD_BYTES) {
    return { error: json(413, { error: "too_large" }) };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { error: json(400, { error: "invalid_json" }) };
  }
  const result = feedbackSchema.safeParse(parsed);
  return result.success
    ? { data: result.data }
    : { error: json(400, { error: "invalid_payload" }) };
}

async function guardFeedback(request: NextRequest): Promise<Response | null> {
  return perimeter(request) ?? (await rateLimited(request.headers));
}

async function safeReportFeedback(
  feedback: ReturnType<typeof feedbackSchema.parse>,
): Promise<void> {
  try {
    await reportFeedback(feedback);
  } catch (error) {
    console.error(
      "[assistant-feedback] no se pudo reportar",
      error instanceof Error ? error.name : "error",
    );
  }
}

export async function POST(request: NextRequest) {
  const blocked = await guardFeedback(request);
  if (blocked) return blocked;
  const { data, error } = await parseFeedbackBody(request);
  if (error || !data) return error ?? json(400, { error: "invalid_payload" });
  scheduleFeedbackMetric(data.rating, data.page);
  await safeReportFeedback(data);
  return json(200, { ok: true });
}
