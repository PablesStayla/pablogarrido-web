/**
 * Embeddings para el asistente IA.
 *
 * Estrategia:
 * 1) Endpoint OpenAI-compatible `{LLM_BASE_URL}/embeddings` (OpenAI y Gemini
 *    por consola lo exponen; Gemini con `gemini-embedding-001`).
 * 2) Si el host es Google y el compat falla, llamada nativa
 *    `{modelo}:embedContent` (misma clave, respuesta `embedding.values`).
 *
 * Nada aquí lanza por problemas de red del caller: los errores suben tipados
 * y la ruta decide (el sitio nunca se rompe: cae a recuperación local).
 */
const DEFAULT_EMBEDDING_MODEL = "gemini-embedding-001";
// Mismo endpoint por defecto que el chat (llm.ts): una sola LLM_API_KEY de
// Google AI Studio habilita chat + embeddings sin configurar nada más.
const DEFAULT_BASE_URL = "https://generativelanguage.googleapis.com/v1beta/openai";
const OUTPUT_DIMENSIONS = 768;

export function embeddingsConfigured(): boolean {
  return Boolean(process.env.LLM_API_KEY);
}

export function embeddingModel(): string {
  return process.env.LLM_EMBEDDING_MODEL || DEFAULT_EMBEDDING_MODEL;
}

type TaskType = "RETRIEVAL_DOCUMENT" | "RETRIEVAL_QUERY";

function endpointBase(): string {
  return (process.env.LLM_BASE_URL || DEFAULT_BASE_URL).replace(/\/+$/, "");
}

function googleNativeBase(): string | null {
  const base = endpointBase();
  if (!base.includes("generativelanguage.googleapis.com")) return null;
  return "https://generativelanguage.googleapis.com";
}

async function fetchJson(url: string, init: RequestInit): Promise<unknown> {
  const response = await fetch(url, {
    ...init,
    signal: AbortSignal.timeout(20_000),
  });
  const body = await response.text();
  if (!response.ok) {
    throw new Error(`embeddings HTTP ${response.status}: ${body.slice(0, 300)}`);
  }
  try {
    return JSON.parse(body) as unknown;
  } catch {
    throw new Error("embeddings: respuesta no JSON");
  }
}

function readOpenAiEmbeddings(payload: unknown): number[][] {
  const data = (payload as { data?: Array<{ embedding?: unknown; index?: number }> }).data;
  if (!Array.isArray(data) || data.length === 0)
    throw new Error("embeddings: forma OpenAI-compatible sin `data`");
  return [...data]
    .sort((a, b) => (a.index ?? 0) - (b.index ?? 0))
    .map((item) => {
      if (!Array.isArray(item.embedding) || item.embedding.length === 0)
        throw new Error("embeddings: vector vacío en respuesta OpenAI-compatible");
      return item.embedding.map(Number);
    });
}

async function embedViaOpenAiCompat(texts: string[]): Promise<number[][]> {
  const payload = await fetchJson(`${endpointBase()}/embeddings`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.LLM_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: embeddingModel(),
      input: texts,
      dimensions: OUTPUT_DIMENSIONS,
    }),
  });
  return readOpenAiEmbeddings(payload);
}

function readNativeVector(payload: unknown): number[] {
  const values = (payload as { embedding?: { values?: unknown } }).embedding?.values;
  if (!Array.isArray(values) || values.length === 0)
    throw new Error("embeddings: respuesta nativa sin vector");
  return values.map(Number);
}

async function embedOneNative(url: string, text: string, taskType: TaskType): Promise<number[]> {
  const payload = await fetchJson(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.LLM_API_KEY}`,
      "x-goog-api-key": process.env.LLM_API_KEY ?? "",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      content: { parts: [{ text }] },
      taskType,
      outputDimensionality: OUTPUT_DIMENSIONS,
    }),
  });
  return readNativeVector(payload);
}

async function embedViaGoogleNative(texts: string[], taskType: TaskType): Promise<number[][]> {
  const host = googleNativeBase();
  if (!host) throw new Error("embeddings: host no es Google");
  const url = `${host}/v1beta/models/${embeddingModel()}:embedContent`;
  const out: number[][] = [];
  // En serie, como antes: el endpoint nativo embebe un texto por llamada.
  for (const text of texts) out.push(await embedOneNative(url, text, taskType));
  return out;
}

export async function embedTexts(
  texts: string[],
  taskType: TaskType = "RETRIEVAL_DOCUMENT",
): Promise<number[][]> {
  if (texts.length === 0) return [];
  try {
    return await embedViaOpenAiCompat(texts);
  } catch (error) {
    if (!googleNativeBase()) throw error;
    // Sin red hacia Google falló el compat: intento nativo con la misma clave.
    return embedViaGoogleNative(texts, taskType);
  }
}

export async function embedQuery(text: string): Promise<number[]> {
  const [vector] = await embedTexts([text], "RETRIEVAL_QUERY");
  return vector;
}
