/**
 * LLM opcional (OpenAI-compatible). Sin clave: el caller usa recuperación local.
 * Nunca lanza: ante cualquier fallo devuelve null y el sitio sigue respondiendo.
 */
export type ChatTurn = { role: "user" | "assistant"; content: string };

export function llmConfigured(): boolean {
  return Boolean(process.env.LLM_API_KEY);
}

export async function llmAnswer(
  question: string,
  history: ChatTurn[],
  systemBrief: string,
  fetchImpl: typeof fetch = fetch,
): Promise<string | null> {
  const base = (process.env.LLM_BASE_URL ?? "https://api.openai.com/v1").replace(/\/$/, "");
  const model = process.env.LLM_MODEL ?? "gpt-4o-mini";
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
