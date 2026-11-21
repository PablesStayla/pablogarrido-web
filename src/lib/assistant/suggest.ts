/**
 * Asistente editorial IA ("Mejora IA"): propone mejoras de contenido/SEO
 * sobre lo publicado en el sitio. NADA se publica sin que un humano las
 * aplique desde /admin/sugerencias.
 *
 * Este módulo es el núcleo: la whitelist de tablas/campos que la IA puede
 * tocar, la construcción del prompt y el parseo/validación estricta de la
 * respuesta. El acceso a datos vive en `src/lib/ai-suggestions.ts`.
 *
 * Proveedor: endpoint OpenAI-compatible. Por defecto Gemini vía LLM_API_KEY;
 * se puede sobreescribir solo para este asistente con AI_SUGGEST_BASE_URL /
 * AI_SUGGEST_MODEL / AI_SUGGEST_API_KEY (p. ej. NVIDIA NIM:
 * https://integrate.api.nvidia.com/v1 + un modelo "instruct" del catálogo).
 * Los embeddings del RAG siguen usando LLM_BASE_URL/LLM_API_KEY — así la
 * editorial IA puede usar otro proveedor sin desalinear los vectores.
 */

export const SUGGESTION_KINDS = ["seo", "copy", "structure", "quality"] as const;
export type SuggestionKind = (typeof SUGGESTION_KINDS)[number];

/** Whitelist de campos (text) que la IA puede proponer modificar. */
export const ALLOWED_TARGETS: Readonly<Record<string, readonly string[]>> = {
  settings: ["title", "tagline", "aboutHeading", "aboutP1", "aboutP2", "aboutP3", "availability"],
  projects: ["title", "category", "summary"],
  courses: ["title", "summary", "landingMd"],
  templates: ["title", "descriptionMd"],
  experience: ["role", "company", "period"],
  education: ["degree", "school", "note"],
  certifications: ["name"],
  skills: ["name"],
  languages: ["name", "level"],
} as const;

export const MAX_SUGGESTIONS = 12;
export const MAX_VALUE_LENGTH = 4000;
export const MAX_SNAPSHOT_VALUE = 900;
export const MAX_SNAPSHOT_ENTRIES = 80;

export type SuggestConfig = { apiKey: string; baseUrl: string; model: string };

const DEFAULT_BASE_URL = "https://generativelanguage.googleapis.com/v1beta/openai";
const DEFAULT_MODEL = "gemini-2.5-flash";

/** Resolución del proveedor para el asistente editorial (Independiente de LLM_*). */
export function suggestConfig(): SuggestConfig | null {
  const apiKey = process.env.AI_SUGGEST_API_KEY?.trim() || process.env.LLM_API_KEY?.trim();
  if (!apiKey) return null;
  const baseUrl = (
    process.env.AI_SUGGEST_BASE_URL?.trim() ||
    process.env.LLM_BASE_URL?.trim() ||
    DEFAULT_BASE_URL
  ).replace(/\/+$/, "");
  const model =
    process.env.AI_SUGGEST_MODEL?.trim() || process.env.LLM_MODEL?.trim() || DEFAULT_MODEL;
  return { apiKey, baseUrl, model };
}

export function suggestionsConfigured(): boolean {
  return suggestConfig() !== null;
}

export type ContentSnapshotEntry = {
  target: string;
  targetId: number;
  field: string;
  value: string;
};
export type ContentSnapshot = ContentSnapshotEntry[];

export function snapshotKey(target: string, targetId: number, field: string): string {
  return `${target}:${targetId}:${field}`;
}

export function isAllowedField(target: string, field: string): boolean {
  return ALLOWED_TARGETS[target]?.includes(field) ?? false;
}

export function truncateForSnapshot(value: string, max = MAX_SNAPSHOT_VALUE): string {
  return value.length > max ? `${value.slice(0, max)}…` : value;
}

export function buildSuggestionPrompt(
  snapshot: ContentSnapshot,
  locale: "es" | "en" = "es",
): { system: string; user: string } {
  const entries = snapshot.slice(0, MAX_SNAPSHOT_ENTRIES);
  const system = `Eres un editor senior de contenido y SEO técnico para el sitio web personal de Pablo Garrido (portafolio profesional en español${locale === "en" ? ", con versión inglesa" : ""}).
Tu trabajo: proponer mejoras CONCRETAS y listas para publicar sobre el contenido ACTUAL del sitio.

Reglas estrictas:
- Responde ÚNICAMENTE un array JSON válido. Sin markdown, sin fences, sin prosa antes o después.
- Cada elemento: {"kind":"seo|copy|structure|quality","target":"<tabla>","targetId":<entero>,"field":"<campo>","title":"<título corto>","rationale":"<por qué mejora>","suggestedValue":"<valor completo listo para publicar>"}.
- Usa EXCLUSIVAMENTE las combinaciones target/targetId/field del snapshot; no inventes filas ni campos.
- NO inventes datos factuales (fechas, empleos, títulos, precios, contacto, URLs). Si falta información, propón SOLO mejoras de redacción/formato y acláralo en rationale.
- suggestedValue debe ser el valor COMPLETO del campo (no un diff ni un fragmento).
- Máximo ${MAX_SUGGESTIONS} sugerencias, prioriza las de mayor impacto.
- Español correcto, tono profesional y directo. Sin emojis.`;
  const user = `Contenido actual (target, targetId, field, valor):\n${JSON.stringify(entries, null, 1)}`;
  return { system, user };
}

export type ParsedSuggestion = {
  kind: SuggestionKind;
  target: string;
  targetId: number;
  field: string;
  title: string;
  rationale: string;
  currentValue: string;
  suggestedValue: string;
};

/** Zod mínimo propio: evitamos arrastrar dependencias al núcleo puro. */
function asRecord(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function asTrimmedString(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (trimmed.length === 0 || trimmed.length > max) return null;
  return trimmed;
}

function asTargetId(value: unknown, target: string): number | null {
  if (target === "settings") return 1;
  if (typeof value !== "number" || !Number.isInteger(value) || value < 1 || value > 1_000_000) {
    return null;
  }
  return value;
}

export type ParseOptions = { max?: number };

/**
 * Parsea la respuesta cruda del LLM contra el snapshot. Nunca lanza:
 * entradas inválidas se descartan con conteo. Solo pasan sugerencias cuyo
 * target/targetId/field existe en el snapshot (anti-alucinación).
 */
export function parseSuggestions(
  rawText: string,
  snapshot: ContentSnapshot,
  options: ParseOptions = {},
): { suggestions: ParsedSuggestion[]; rejected: number } {
  const max = options.max ?? MAX_SUGGESTIONS;
  const byKey = new Map(
    snapshot.map((entry) => [snapshotKey(entry.target, entry.targetId, entry.field), entry.value]),
  );

  const start = rawText.indexOf("[");
  const end = rawText.lastIndexOf("]");
  if (start === -1 || end === -1 || end <= start) return { suggestions: [], rejected: 1 };

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText.slice(start, end + 1));
  } catch {
    return { suggestions: [], rejected: 1 };
  }
  if (!Array.isArray(parsed)) return { suggestions: [], rejected: 1 };

  const suggestions: ParsedSuggestion[] = [];
  const seen = new Set<string>();
  let rejected = 0;

  for (const item of parsed) {
    if (suggestions.length >= max) break;
    const suggestion = parseOne(item, byKey);
    if (!suggestion) {
      rejected += 1;
      continue;
    }
    const key = pendingKey(suggestion);
    if (seen.has(key)) {
      rejected += 1;
      continue;
    }
    seen.add(key);
    suggestions.push(suggestion);
  }

  return { suggestions, rejected };
}

/** Valida un ítem crudo del LLM contra el snapshot. null = descartado. */
function parseOne(item: unknown, byKey: Map<string, string>): ParsedSuggestion | null {
  const record = asRecord(item);
  if (!record) return null;

  const kind = SUGGESTION_KINDS.includes(record.kind as SuggestionKind)
    ? (record.kind as SuggestionKind)
    : null;
  const target = asTrimmedString(record.target, 40);
  const field = asTrimmedString(record.field, 60);
  if (!kind || !target || !field || !isAllowedField(target, field)) return null;

  const targetId = asTargetId(record.targetId, target);
  const title = asTrimmedString(record.title, 160);
  const rationale = asTrimmedString(record.rationale, 600);
  const suggestedValue = asTrimmedString(record.suggestedValue, MAX_VALUE_LENGTH);
  if (targetId === null || !title || !rationale || !suggestedValue) return null;

  const currentValue = byKey.get(snapshotKey(target, targetId, field));
  if (currentValue === undefined) return null; // objetivo alucinado
  if (suggestedValue.trim() === currentValue.trim()) return null; // nada nuevo

  return {
    kind,
    target,
    targetId,
    field,
    title,
    rationale,
    currentValue,
    suggestedValue: suggestedValue.trim(),
  };
}

/** Clave no ambigua para el dedupe contra sugerencias pendientes en BD. */
export function pendingKey(suggestion: {
  target: string;
  targetId: number;
  field: string;
  suggestedValue: string;
}): string {
  return `${snapshotKey(suggestion.target, suggestion.targetId, suggestion.field)}»${suggestion.suggestedValue.trim()}`;
}

export type ChatMessage = { role: "system" | "user"; content: string };
export type SuggestChatFn = (system: string, user: string) => Promise<string | null>;

/**
 * Llama al proveedor OpenAI-compatible configurado. Nunca lanza:
 * devuelve null ante cualquier fallo (clave, red, cuota, forma).
 */
export async function suggestChatComplete(
  config: SuggestConfig,
  system: string,
  user: string,
  fetchImpl: typeof fetch = fetch,
): Promise<string | null> {
  try {
    const response = await fetchImpl(`${config.baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${config.apiKey}`,
      },
      signal: AbortSignal.timeout(45_000),
      body: JSON.stringify({
        model: config.model,
        temperature: 0.3,
        max_tokens: 3000,
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
      } satisfies { messages: ChatMessage[] } & Record<string, unknown>),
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
