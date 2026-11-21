import * as Sentry from "@sentry/nextjs";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { tryGetPool } from "@/db";
import { isBotUserAgent } from "@/lib/analytics/detect";
import { assistantFallback, retrieveAnswer } from "@/lib/assistant/answer";
import { embedQuery } from "@/lib/assistant/embed";
import { geminiChatReply, geminiConfigured } from "@/lib/assistant/gemini";
import { knowledgeBrief } from "@/lib/assistant/knowledge";
import { type ChatTurn, llmAnswer, llmConfigured } from "@/lib/assistant/llm";
import { formatRagContext, ragSources, retrieveRagChunks } from "@/lib/assistant/rag";
import {
  type AssistantRole,
  type AssistantSpeed,
  composeSystemInstruction,
  modelForAssistantSpeed,
} from "@/lib/assistant/roles";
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
    role: z.enum(["portfolio", "tutor", "recruiter"]).default("portfolio"),
    speed: z.enum(["standard", "fast"]).default("standard"),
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
  if (process.env.NODE_ENV === "production" && isBotUserAgent(ua)) {
    return new Response(null, { status: 204 });
  }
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
  role: AssistantRole,
): Promise<{ systemInstruction: string; sources: string[] }> {
  const baseBrief = knowledgeBrief(english);
  try {
    const pool = await tryGetPool();
    if (!pool) {
      return {
        systemInstruction: composeSystemInstruction({ role, brief: baseBrief, english }),
        sources: [],
      };
    }
    const hits = await retrieveRagChunks(pool, await embedQuery(question));
    if (hits.length === 0) {
      return {
        systemInstruction: composeSystemInstruction({ role, brief: baseBrief, english }),
        sources: [],
      };
    }
    Sentry.addBreadcrumb({
      category: "assistant.rag",
      level: "info",
      message: "rag hits",
      data: { hit_count: hits.length, top_score: Number(hits[0].score.toFixed(3)) },
    });
    const ragBrief = `${baseBrief}\n\n═══\nCONTEXTO RECUPERADO DEL CONTENIDO DEL SITIO (prioriza esto sobre el resto del brief; cita la ruta entre paréntesis cuando aporte; si no alcanza para responder, dilo abiertamente y sugiere escribir al correo del brief):\n${formatRagContext(
      hits,
    )}\n═══`;
    return {
      systemInstruction: composeSystemInstruction({ role, brief: ragBrief, english }),
      sources: ragSources(hits),
    };
  } catch (error) {
    Sentry.captureException(error, { tags: { module: "assistant.rag" } });
    console.error(
      "[assistant] RAG no disponible",
      error instanceof Error ? `${error.name}: ${error.message.slice(0, 200)}` : "error",
    );
    return {
      systemInstruction: composeSystemInstruction({ role, brief: baseBrief, english }),
      sources: [],
    };
  }
}

async function geminiReply({
  question,
  history,
  english,
  role,
  speed,
}: {
  question: string;
  history: ChatTurn[];
  english: boolean;
  role: AssistantRole;
  speed: AssistantSpeed;
}): Promise<Response> {
  const model = modelForAssistantSpeed(speed);
  const { systemInstruction, sources } = await briefWithRag(question, english, role);
  const startedAt = Date.now();
  const result = await geminiChatReply({
    question,
    history,
    systemInstruction,
    model,
    english,
  });

  if (!result.ok) {
    Sentry.captureMessage(`[assistant] Gemini error ${result.status}: ${result.message}`, {
      level: "warning",
      tags: { module: "assistant.gemini", model, role },
    });
    return json(result.status, {
      error: "gemini_error",
      message: result.message,
      role,
      model,
    });
  }

  Sentry.addBreadcrumb({
    category: "assistant.gemini",
    level: "info",
    message: "gemini chat reply",
    data: { latency_ms: Date.now() - startedAt, model, role, rag_sources: sources.length },
  });
  const citation =
    sources.length > 0 ? `\n\n${english ? "Sources" : "Fuentes"}: ${sources.join(", ")}` : "";
  return json(200, {
    reply: result.reply + citation,
    mode: "llm",
    provider: "gemini",
    model,
    role,
    sources,
  });
}

async function llmReply(
  question: string,
  history: ChatTurn[],
  english: boolean,
  role: AssistantRole,
): Promise<{ reply: string; sources: string[] } | null> {
  if (!llmConfigured()) return null;
  const { systemInstruction, sources } = await briefWithRag(question, english, role);
  const startedAt = Date.now();
  const reply = await llmAnswer(question, history, systemInstruction);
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
  const history = parsed.messages.slice(0, -1).slice(-10) as ChatTurn[];

  if (geminiConfigured()) {
    return geminiReply({
      question: last.content,
      history,
      english,
      role: parsed.role,
      speed: parsed.speed,
    });
  }

  // LLM compatible opcional con contexto RAG; si no hay clave o falla, recuperación local.
  const result = await llmReply(last.content, history, english, parsed.role);
  if (result) {
    return json(200, {
      reply: result.reply,
      mode: "llm",
      role: parsed.role,
      sources: result.sources,
    });
  }
  const fallbackReply = retrieveAnswer(last.content, english) ?? assistantFallback(english);
  return json(200, { reply: fallbackReply, mode: "retrieval", role: parsed.role });
}
