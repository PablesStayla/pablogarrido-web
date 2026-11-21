/**
 * LLM opcional (OpenAI-compatible). Sin clave: el caller usa recuperación local.
 * Nunca lanza: ante cualquier fallo devuelve null y el sitio sigue respondiendo.
 *
 * Defaults: Gemini 2.5 Flash vía el endpoint OpenAI-compatible de Google
 * (generativelanguage.googleapis.com), el mismo proveedor de los embeddings
 * del RAG — basta una clave de Google AI Studio (LLM_API_KEY) para tener
 * chat + embeddings. OpenAI/Groq siguen disponibles con LLM_BASE_URL/
 * LLM_MODEL explícitos.
 */
export type ChatTurn = { role: "user" | "assistant"; content: string };

const DEFAULT_BASE_URL = "https://generativelanguage.googleapis.com/v1beta/openai";
const DEFAULT_MODEL = "gemini-2.5-flash";

const PLACEHOLDER_LLM_KEY_RE =
  /^(my_llm_api_key|my_gemini_api_key|your_api_key|llm_api_key|placeholder|todo|changeme|<[^>]+>)$/i;

export function llmConfigured(): boolean {
  const key = process.env.LLM_API_KEY?.trim();
  return Boolean(key && !PLACEHOLDER_LLM_KEY_RE.test(key));
}

export async function llmAnswer(
  question: string,
  history: ChatTurn[],
  systemBrief: string,
  fetchImpl: typeof fetch = fetch,
): Promise<string | null> {
  const base = (process.env.LLM_BASE_URL || DEFAULT_BASE_URL).replace(/\/$/, "");
  const model = process.env.LLM_MODEL || DEFAULT_MODEL;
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
        max_tokens: 320,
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
