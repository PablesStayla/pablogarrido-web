import * as Sentry from "@sentry/nextjs";
import { after, type NextRequest } from "next/server";
import { z } from "zod";
import { tryGetPool } from "@/db";
import { isBotUserAgent } from "@/lib/analytics/detect";
import {
  assistantFallback,
  followUpsFor,
  type LiveCatalog,
  type RetrievalMatch,
  retrieveAnswerMatch,
  retrieveCatalogAnswer,
} from "@/lib/assistant/answer";
import { embedQuery } from "@/lib/assistant/embed";
import { knowledgeBrief } from "@/lib/assistant/knowledge";
import { type ChatTurn, llmAnswer, llmAnswerStream, llmConfigured } from "@/lib/assistant/llm";
import { formatRagContext, ragSources, retrieveRagChunks } from "@/lib/assistant/rag";
import { recordAssistantEvent } from "@/lib/assistant/telemetry";
import { getProjects, getPublishedCourses, getPublishedTemplates } from "@/lib/data";
import { isUnconfiguredDatabaseError } from "@/lib/fallback-content";
import { clientIp, consumeRateLimit, rateLimitKey } from "@/lib/rate-limit";
import { isSameOrigin } from "@/lib/request-origin";

export const runtime = "nodejs";

// Holgura para historiales con respuestas largas del modelo (sigue acotado).
const MAX_PAYLOAD_BYTES = 24_000;
const MAX_USER_CHARS = 600;
/** Contexto que se conserva de cada respuesta previa del asistente. */
const ASSISTANT_CONTEXT_CHARS = 600;
const userTurnSchema = z
  .object({
    role: z.literal("user"),
    content: z.string().min(1).max(MAX_USER_CHARS),
  })
  .strict();
// Las respuestas del modelo suelen superar 600 caracteres: antes se rechazaba
// toda la conversación (400) desde la segunda pregunta. Ahora se recortan.
const assistantTurnSchema = z
  .object({
    role: z.literal("assistant"),
    content: z
      .string()
      .min(1)
      .max(4000)
      .transform((text) => text.slice(0, ASSISTANT_CONTEXT_CHARS)),
  })
  .strict();
const turnSchema = z.discriminatedUnion("role", [userTurnSchema, assistantTurnSchema]);
const payloadSchema = z
  .object({
    locale: z.enum(["es", "en"]).default("es"),
    messages: z.array(turnSchema).min(1).max(12),
    page: z
      .string()
      .max(120)
      .regex(/^\/[A-Za-z0-9\-/#]*$/)
      .optional(),
    stream: z.boolean().optional(),
  })
  .strict();

type StructuredReply = {
  reply: string;
  mode: "llm" | "retrieval";
  sources: string[];
  followUps: string[];
};

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });

function scheduleFallbackMetric(mode: "llm" | "retrieval", page?: string): void {
  const task = () => recordAssistantEvent("assistant_fallback", mode, page);
  try {
    after(task);
  } catch {
    void task();
  }
}

function perimeter(request: NextRequest): Response | null {
  const ua = request.headers.get("user-agent") ?? "";
  // Mismo origen únicamente: el widget usa rutas relativas.
  if (!isSameOrigin(request)) return json(403, { error: "forbidden" });
  if (isBotUserAgent(ua)) return new Response(null, { status: 204 });
  return null;
}

function logRateLimitFailure(error: unknown): void {
  if (isUnconfiguredDatabaseError(error)) return;
  console.error(
    "[assistant] rate-limit no disponible",
    error instanceof Error ? error.name : "error",
  );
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
    logRateLimitFailure(error);
    return null;
  }
}

async function loadLiveCatalog(): Promise<LiveCatalog> {
  const [courses, templates, projects] = await Promise.all([
    getPublishedCourses().catch(() => []),
    getPublishedTemplates().catch(() => []),
    getProjects().catch(() => []),
  ]);
  return { courses, templates, projects };
}

async function resolveLocalReply(
  question: string,
  english: boolean,
  page?: string,
): Promise<StructuredReply> {
  const catalog = await loadLiveCatalog();
  const match: RetrievalMatch | null =
    retrieveCatalogAnswer(question, english, catalog) ?? retrieveAnswerMatch(question, english);
  if (match) {
    return {
      reply: match.reply,
      mode: "retrieval",
      sources: match.sources,
      followUps: followUpsFor(match.topic, match.sources, english),
    };
  }
  scheduleFallbackMetric("retrieval", page);
  return {
    reply: assistantFallback(english),
    mode: "retrieval",
    sources: ["/contacto"],
    followUps: followUpsFor("default", [], english),
  };
}

async function briefWithRag(
  question: string,
  english: boolean,
  page?: string,
): Promise<{ systemBrief: string; sources: string[] }> {
  const systemBrief = knowledgeBrief(english, page);
  try {
    const pool = await tryGetPool();
    if (!pool) return { systemBrief, sources: [] };
    const hits = await retrieveRagChunks(pool, await embedQuery(question), {
      topK: 4,
      minScore: 0.2,
      currentPage: page,
    });
    if (hits.length === 0) return { systemBrief, sources: [] };
    Sentry.addBreadcrumb({
      category: "assistant.rag",
      level: "info",
      message: "rag hits",
      data: { hit_count: hits.length, top_score: Number(hits[0].score.toFixed(3)) },
    });
    return {
      systemBrief: `${systemBrief}\n\n═══\nCONTEXTO RECUPERADO DEL CONTENIDO DEL SITIO (prioriza esto sobre el resto del brief; si no alcanza para responder, dilo abiertamente y sugiere escribir al correo del brief):\n${formatRagContext(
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
  page?: string,
): Promise<StructuredReply | null> {
  if (!llmConfigured()) return null;
  const { systemBrief, sources } = await briefWithRag(question, english, page);
  const startedAt = Date.now();
  const reply = await llmAnswer(question, history, systemBrief);
  if (!reply) {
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
  return {
    reply,
    mode: "llm",
    sources,
    followUps: followUpsFor(undefined, sources, english),
  };
}

function encodeSse(event: string, data: unknown): Uint8Array {
  return new TextEncoder().encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}

function emitFullReply(
  controller: ReadableStreamDefaultController<Uint8Array>,
  result: StructuredReply,
): void {
  controller.enqueue(
    encodeSse("meta", {
      mode: result.mode,
      sources: result.sources,
      followUps: result.followUps,
    }),
  );
  controller.enqueue(encodeSse("delta", { text: result.reply }));
  controller.enqueue(encodeSse("done", {}));
}

async function streamLlmOrFallback(
  controller: ReadableStreamDefaultController<Uint8Array>,
  params: {
    question: string;
    history: ChatTurn[];
    english: boolean;
    page?: string;
    signal: AbortSignal;
  },
): Promise<void> {
  if (!llmConfigured()) {
    emitFullReply(
      controller,
      await resolveLocalReply(params.question, params.english, params.page),
    );
    return;
  }
  const { systemBrief, sources } = await briefWithRag(params.question, params.english, params.page);
  const stream = llmAnswerStream(params.question, params.history, systemBrief, {
    signal: params.signal,
  });
  const first = await stream.next();
  if (first.done || !first.value) {
    emitFullReply(
      controller,
      await resolveLocalReply(params.question, params.english, params.page),
    );
    return;
  }
  controller.enqueue(
    encodeSse("meta", {
      mode: "llm",
      sources,
      followUps: followUpsFor(undefined, sources, params.english),
    }),
  );
  controller.enqueue(encodeSse("delta", { text: first.value }));
  for await (const chunk of stream) {
    controller.enqueue(encodeSse("delta", { text: chunk }));
  }
  controller.enqueue(encodeSse("done", {}));
}

function sseResponse(params: {
  question: string;
  history: ChatTurn[];
  english: boolean;
  page?: string;
  signal: AbortSignal;
}): Response {
  const readable = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        await streamLlmOrFallback(controller, params);
      } finally {
        controller.close();
      }
    },
  });
  return new Response(readable, {
    status: 200,
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-store, no-transform",
      Connection: "keep-alive",
    },
  });
}

async function parseRequestBody(
  request: NextRequest,
): Promise<{ data?: z.infer<typeof payloadSchema>; error?: Response }> {
  const raw = await request.text();
  if (new TextEncoder().encode(raw).byteLength > MAX_PAYLOAD_BYTES) {
    return { error: json(413, { error: "too_large" }) };
  }
  try {
    return { data: payloadSchema.parse(JSON.parse(raw)) };
  } catch {
    return { error: json(400, { error: "invalid_payload" }) };
  }
}

function wantsEventStream(request: NextRequest, parsed: z.infer<typeof payloadSchema>): boolean {
  if (parsed.stream === true) return true;
  const accept = request.headers.get("accept");
  return typeof accept === "string" && accept.includes("text/event-stream");
}

async function respondToQuestion(
  request: NextRequest,
  parsed: z.infer<typeof payloadSchema>,
  question: string,
): Promise<Response> {
  const english = parsed.locale === "en";
  const history = parsed.messages.slice(0, -1).slice(-6) as ChatTurn[];
  if (wantsEventStream(request, parsed)) {
    return sseResponse({
      question,
      history,
      english,
      page: parsed.page,
      signal: request.signal,
    });
  }
  const llm = await llmReply(question, history, english, parsed.page);
  const result = llm ?? (await resolveLocalReply(question, english, parsed.page));
  return json(200, result);
}

async function guardRequest(request: NextRequest): Promise<Response | null> {
  return perimeter(request) ?? (await rateLimited(request.headers));
}

function extractUserQuestion(parsed: z.infer<typeof payloadSchema>): string | null {
  const last = parsed.messages.at(-1);
  return last?.role === "user" ? last.content : null;
}

export async function POST(request: NextRequest) {
  const blocked = await guardRequest(request);
  if (blocked) return blocked;
  const { data: parsed, error } = await parseRequestBody(request);
  if (error) return error;
  if (!parsed) return json(400, { error: "invalid_payload" });
  const question = extractUserQuestion(parsed);
  if (!question) return json(400, { error: "missing_user_message" });
  return respondToQuestion(request, parsed, question);
}
