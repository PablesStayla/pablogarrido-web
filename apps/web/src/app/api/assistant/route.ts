import type { NextRequest } from "next/server";
import { z } from "zod";
import { isBotUserAgent } from "@/lib/analytics/detect";
import { assistantFallback, retrieveAnswer } from "@/lib/assistant/answer";
import { knowledgeBrief } from "@/lib/assistant/knowledge";
import { type ChatTurn, llmAnswer, llmConfigured } from "@/lib/assistant/llm";
import { clientIp, consumeRateLimit, rateLimitKey } from "@/lib/rate-limit";

export const runtime = "nodejs";

const MAX_PAYLOAD_BYTES = 8000;
const turnSchema = z
  .object({
    role: z.enum(["user", "assistant"]),
    content: z.string().min(1).max(600),
  })
  .strict();
const payloadSchema = z
  .object({
    locale: z.enum(["es", "en"]).default("es"),
    messages: z.array(turnSchema).min(1).max(12),
  })
  .strict();

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });

export async function POST(request: NextRequest) {
  const ua = request.headers.get("user-agent") ?? "";
  // Mismo origen únicamente: el widget usa rutas relativas.
  if (request.headers.get("origin") !== request.nextUrl.origin)
    return json(403, { error: "forbidden" });
  if (isBotUserAgent(ua)) return new Response(null, { status: 204 });
  // Límite persistente por IP (HMAC, nunca en claro). Si la BD falla, se permite y se registra.
  try {
    const allowed = await consumeRateLimit(
      rateLimitKey("assistant", clientIp(request.headers)),
      15,
      60_000,
    );
    if (!allowed) return json(429, { error: "rate_limited" });
  } catch (error) {
    console.error(
      "[assistant] rate-limit no disponible",
      error instanceof Error ? error.name : "error",
    );
  }
  const raw = await request.text();
  if (new TextEncoder().encode(raw).byteLength > MAX_PAYLOAD_BYTES)
    return json(413, { error: "too_large" });
  let parsed: z.infer<typeof payloadSchema>;
  try {
    parsed = payloadSchema.parse(JSON.parse(raw));
  } catch {
    return json(400, { error: "invalid_payload" });
  }
  const last = parsed.messages.at(-1);
  if (last?.role !== "user") return json(400, { error: "missing_user_message" });
  const english = parsed.locale === "en";
  const history = parsed.messages.slice(0, -1).slice(-6) as ChatTurn[];
  const brief = knowledgeBrief(english);
  // LLM opcional; si no hay clave o falla, responde la recuperación local.
  const llmReply = llmConfigured() ? await llmAnswer(last.content, history, brief) : null;
  if (llmReply) return json(200, { reply: llmReply, mode: "llm" });
  const reply = retrieveAnswer(last.content, english) ?? assistantFallback(english);
  return json(200, { reply, mode: "retrieval" });
}
