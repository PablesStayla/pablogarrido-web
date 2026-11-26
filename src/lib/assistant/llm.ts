/**
 * LLM opcional (OpenAI-compatible). Sin clave: el caller usa recuperación local.
 * Nunca lanza: ante cualquier fallo devuelve null y el sitio sigue respondiendo.
 *
 * Defaults: Gemini 3.5 Flash vía el endpoint OpenAI-compatible de Google
 * (generativelanguage.googleapis.com), el mismo proveedor de los embeddings
 * del RAG — basta una clave de Google AI Studio (LLM_API_KEY) para tener
 * chat + embeddings. OpenAI/Groq siguen disponibles con LLM_BASE_URL/
 * LLM_MODEL explícitos.
 */
export type ChatTurn = { role: "user" | "assistant"; content: string };

const DEFAULT_BASE_URL = "https://generativelanguage.googleapis.com/v1beta/openai";
const DEFAULT_MODEL = "gemini-3.5-flash";
// 1024: los modelos con "thinking" consumen parte del presupuesto antes del
// texto; con 320 la respuesta llegaba vacía o truncada y se caía al fallback.
const MAX_TOKENS = 1024;

export function llmConfigured(): boolean {
  return Boolean(process.env.LLM_API_KEY);
}

function buildChatBody(
  question: string,
  history: ChatTurn[],
  systemBrief: string,
  stream: boolean,
): { url: string; body: string } {
  const base = (process.env.LLM_BASE_URL || DEFAULT_BASE_URL).replace(/\/$/, "");
  const model = process.env.LLM_MODEL || DEFAULT_MODEL;
  // Gemini 3 razona antes de responder; "low" baja a ~2 s y conserva la calidad.
  const reasoningEffort = base.includes("generativelanguage.googleapis.com")
    ? { reasoning_effort: "low" }
    : {};
  return {
    url: `${base}/chat/completions`,
    body: JSON.stringify({
      model,
      temperature: 0.3,
      max_tokens: MAX_TOKENS,
      ...(stream ? { stream: true } : {}),
      ...reasoningEffort,
      messages: [
        { role: "system", content: systemBrief },
        ...history
          .slice(-6)
          .map((turn) => ({ role: turn.role, content: turn.content.slice(0, 600) })),
        { role: "user", content: question },
      ],
    }),
  };
}

function chatHeaders(): HeadersInit {
  return {
    "Content-Type": "application/json",
    Authorization: `Bearer ${process.env.LLM_API_KEY}`,
  };
}

function firstMessageContent(data: unknown): unknown {
  return (data as { choices?: Array<{ message?: { content?: unknown } }> } | null)?.choices?.[0]
    ?.message?.content;
}

function trimmedText(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

export async function llmAnswer(
  question: string,
  history: ChatTurn[],
  systemBrief: string,
  fetchImpl: typeof fetch = fetch,
): Promise<string | null> {
  const { url, body } = buildChatBody(question, history, systemBrief, false);
  try {
    const response = await fetchImpl(url, {
      method: "POST",
      headers: chatHeaders(),
      signal: AbortSignal.timeout(15000),
      body,
    });
    if (!response.ok) return null;
    return trimmedText(firstMessageContent(await response.json()));
  } catch {
    return null;
  }
}

function nonEmptyString(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

function extractDeltaContent(payload: string): string | null {
  try {
    const parsed = JSON.parse(payload) as { choices?: Array<{ delta?: { content?: unknown } }> };
    const firstChoice = Array.isArray(parsed.choices) ? parsed.choices[0] : undefined;
    return nonEmptyString(firstChoice?.delta?.content);
  } catch {
    return null;
  }
}

/** Extrae el delta de texto de una línea SSE `data: {...}` OpenAI-compatible. */
export function parseSseDelta(line: string): string | null {
  const trimmed = line.trim();
  if (!trimmed.startsWith("data:")) return null;
  const payload = trimmed.slice(5).trim();
  if (!payload || payload === "[DONE]") return null;
  return extractDeltaContent(payload);
}

function buildStreamSignal(signal?: AbortSignal): AbortSignal {
  const timeout = AbortSignal.timeout(25000);
  return signal ? AbortSignal.any([signal, timeout]) : timeout;
}

async function openStreamReader(
  url: string,
  body: string,
  fetchImpl: typeof fetch,
  signal?: AbortSignal,
): Promise<ReadableStreamDefaultReader<Uint8Array> | null> {
  try {
    const response = await fetchImpl(url, {
      method: "POST",
      headers: chatHeaders(),
      signal: buildStreamSignal(signal),
      body,
    });
    return response.ok ? (response.body?.getReader() ?? null) : null;
  } catch {
    return null;
  }
}

function splitDeltas(buffer: string): { deltas: string[]; rest: string } {
  const lines = buffer.split("\n");
  const rest = lines.pop() ?? "";
  const deltas: string[] = [];
  for (const line of lines) {
    const delta = parseSseDelta(line);
    if (delta) deltas.push(delta);
  }
  return { deltas, rest };
}

/**
 * Streaming SSE del proveedor OpenAI-compatible.
 * Si falla antes de emitir tokens, finaliza vacío para que el caller degrade a recuperación local.
 */
export async function* llmAnswerStream(
  question: string,
  history: ChatTurn[],
  systemBrief: string,
  options?: { signal?: AbortSignal; fetchImpl?: typeof fetch },
): AsyncGenerator<string> {
  const { url, body } = buildChatBody(question, history, systemBrief, true);
  const fetchImpl = options?.fetchImpl ?? fetch;
  const reader = await openStreamReader(url, body, fetchImpl, options?.signal);
  if (!reader) return;
  yield* readDeltas(reader);
}

/** Emite los deltas del stream SSE; ante un corte cierra con lo ya emitido. */
async function* readDeltas(
  reader: ReadableStreamDefaultReader<Uint8Array>,
): AsyncGenerator<string> {
  const decoder = new TextDecoder();
  let buffer = "";
  try {
    for (let next = await reader.read(); !next.done; next = await reader.read()) {
      const { deltas, rest } = splitDeltas(buffer + decoder.decode(next.value, { stream: true }));
      buffer = rest;
      yield* deltas;
    }
  } catch {
    // Corte de red o aborto del cliente: se cierra el stream con lo ya emitido.
  } finally {
    reader.releaseLock();
  }
}
