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

export async function llmAnswer(
  question: string,
  history: ChatTurn[],
  systemBrief: string,
  fetchImpl: typeof fetch = fetch,
): Promise<string | null> {
  const base = (process.env.LLM_BASE_URL || DEFAULT_BASE_URL).replace(/\/$/, "");
  const model = process.env.LLM_MODEL || DEFAULT_MODEL;
  // Gemini 3 razona antes de responder; con el brief completo el nivel por
  // defecto tarda ~20 s y agota el timeout (fallback a recuperación local).
  // "low" baja a ~2 s y conserva la calidad para respuestas breves.
  const reasoningEffort = base.includes("generativelanguage.googleapis.com")
    ? { reasoning_effort: "low" }
    : {};
  try {
    const response = await fetchImpl(`${base}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${process.env.LLM_API_KEY}`,
      },
      signal: AbortSignal.timeout(15000),
      body: JSON.stringify({
        model,
        temperature: 0.3,
        max_tokens: MAX_TOKENS,
        ...reasoningEffort,
        messages: [
          { role: "system", content: systemBrief },
          ...history
            .slice(-6)
            .map((turn) => ({ role: turn.role, content: turn.content.slice(0, 600) })),
          { role: "user", content: question },
        ],
      }),
    });
    if (!response.ok) return null;
    const data: unknown = await response.json();
    const text = (data as { choices?: Array<{ message?: { content?: unknown } }> })?.choices?.[0]
      ?.message?.content;
    return typeof text === "string" && text.trim() ? text.trim() : null;
  } catch {
    return null;
  }
}
