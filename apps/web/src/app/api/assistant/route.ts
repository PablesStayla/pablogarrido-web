import * as Sentry from "@sentry/nextjs";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { tryGetPool } from "@/db";
import { isBotUserAgent } from "@/lib/analytics/detect";
import { assistantFallback, retrieveAnswer } from "@/lib/assistant/answer";
import { embedQuery } from "@/lib/assistant/embed";
import { knowledgeBrief } from "@/lib/assistant/knowledge";
import { type ChatTurn, llmAnswer, llmConfigured } from "@/lib/assistant/llm";
import { formatRagContext, ragSources, retrieveRagChunks } from "@/lib/assistant/rag";
import { clientIp, consumeRateLimit, rateLimitKey } from "@/lib/rate-limit";
import { isSameOrigin } from "@/lib/request-origin";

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

function perimeter(request: NextRequest): Response | null {
  const ua = request.headers.get("user-agent") ?? "";
  // Mismo origen únicamente: el widget usa rutas relativas.
  if (!isSameOrigin(request)) return json(403, { error: "forbidden" });
  if (isBotUserAgent(ua)) return new Response(null, { status: 204 });
  return null;
}

async function rateLimited(headers: Headers): Promise<Response | null> {
  // Límite persistente por IP (HMAC, nunca en claro). Si la BD falla, se permite y se registra.
  try {
    const allowed = await consumeRateLimit(
      rateLimitKey("assistant", clientIp(headers)),
      15,
      60_000,
    );
    return allowed ? null : json(429, { error: "rate_limited" });
  } catch (error) {
    console.error(
      "[assistant] rate-limit no disponible",
      error instanceof Error ? error.name : "error",
    );
    return null;
  }
}

async function briefWithRag(
  question: string,
  english: boolean,
): Promise<{ systemBrief: string; sources: string[] }> {
  const systemBrief = knowledgeBrief(english);
  try {
    const pool = await tryGetPool();
    if (!pool) return { systemBrief, sources: [] };
    const hits = await retrieveRagChunks(pool, await embedQuery(question));
    if (hits.length === 0) return { systemBrief, sources: [] };
    Sentry.addBreadcrumb({
      category: "assistant.rag",
      level: "info",
      message: "rag hits",
      data: { hit_count: hits.length, top_score: Number(hits[0].score.toFixed(3)) },
    });
    return {
      systemBrief: `${systemBrief}\n\n═══\nCONTEXTO RECUPERADO DEL CONTENIDO DEL SITIO (prioriza esto sobre el resto del brief; cita la ruta entre paréntesis cuando aporte; si no alcanza para responder, dilo abiertamente y sugiere escribir al correo del brief):\n${formatRagContext(
        hits,
      )}\n═══`,
      sources: ragSources(hits),
    };
  } catch (error) {
    Sentry.captureException(error, { tags: { module: "assistant.rag" } });
    console.error(
      "[assistant] RAG no disponible",
      error instanceof Error ? `${error.name}: ${error.message.slice(0, 200)}` : "error",
    );
    return { systemBrief, sources: [] };
  }
}

async function llmReply(
  question: string,
  history: ChatTurn[],
  english: boolean,
): Promise<{ reply: string; sources: string[] } | null> {
  if (!llmConfigured()) return null;
  const { systemBrief, sources } = await briefWithRag(question, english);
  const startedAt = Date.now();
  const reply = await llmAnswer(question, history, systemBrief);
  if (!reply) {
    // Configurado pero falló (clave, red, cuota): se degrada a recuperación local.
    Sentry.captureMessage("[assistant] LLM sin respuesta; se usa recuperación local", {
      level: "warning",
      tags: { module: "assistant.llm" },
    });
    return null;
  }
  Sentry.addBreadcrumb({
    category: "assistant.llm",
    level: "info",
    message: "llm reply",
    data: { latency_ms: Date.now() - startedAt, rag_sources: sources.length },
  });
  const citation =
    sources.length > 0 ? `\n\n${english ? "Sources" : "Fuentes"}: ${sources.join(", ")}` : "";
  return { reply: reply + citation, sources };
}

export async function POST(request: NextRequest) {
  const perimeterResponse = perimeter(request);
  if (perimeterResponse) return perimeterResponse;
  const limitResponse = await rateLimited(request.headers);
  if (limitResponse) return limitResponse;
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
  // LLM opcional con contexto RAG; si no hay clave o falla, recuperación local.
  const result = await llmReply(last.content, history, english);
  if (result) return json(200, { reply: result.reply, mode: "llm", sources: result.sources });
  const fallbackReply = retrieveAnswer(last.content, english) ?? assistantFallback(english);
  return json(200, { reply: fallbackReply, mode: "retrieval" });
}
