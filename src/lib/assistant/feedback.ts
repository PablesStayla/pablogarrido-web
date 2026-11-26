import { z } from "zod";

/**
 * Esquema del feedback 👍/👎 del asistente IA (widget → /api/assistant/feedback).
 * Deliberadamente NO acepta texto libre ni el contenido de la conversación:
 * viaja poco, es agregable y no puede filtrar PII (el usuario pudo escribir un correo).
 */
export const feedbackSchema = z.object({
  rating: z.enum(["up", "down"]),
  mode: z.enum(["llm", "retrieval"]).nullish(),
  sources: z.array(z.string().max(120)).max(8).nullish(),
  locale: z.enum(["es", "en"]).nullish(),
  page: z
    .string()
    .max(120)
    .regex(/^\/[A-Za-z0-9\-/#]*$/)
    .nullish(),
});

export type AssistantFeedback = z.infer<typeof feedbackSchema>;

function orDefault(value: string | null | undefined, fallback: string): string {
  return value ?? fallback;
}

/** Extra de contexto para Sentry/logs. Todo acotado y sin contenido. */
export function feedbackContext(feedback: AssistantFeedback): Record<string, string> {
  return {
    rating: feedback.rating,
    mode: orDefault(feedback.mode, "unknown"),
    sources: orDefault(feedback.sources?.join(", "), ""),
    locale: orDefault(feedback.locale, "unknown"),
    page: orDefault(feedback.page, "/"),
  };
}
