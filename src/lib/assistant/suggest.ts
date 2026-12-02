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

/**
 * Whitelist de campos (text) que la IA puede proponer modificar.
 * `settings.title` queda fuera a propósito: es el título profesional (dato
 * factual) y el sitio ya lo compone como «nombre — título»; la IA tendía a
 * anteponer el nombre y duplicarlo.
 */
export const ALLOWED_TARGETS: Readonly<Record<string, readonly string[]>> = {
  settings: ["tagline", "aboutHeading", "aboutP1", "aboutP2", "aboutP3", "availability"],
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
const DEFAULT_MODEL = "gemini-3.5-flash";

function firstNonEmpty(values: readonly (string | undefined)[], fallback = ""): string {
  for (const raw of values) {
    const trimmed = raw ? raw.trim() : "";
    if (trimmed) return trimmed;
  }
  return fallback;
}

/** Resolución del proveedor para el asistente editorial (independiente de LLM_*). */
export function suggestConfig(): SuggestConfig | null {
  const apiKey = firstNonEmpty([process.env.AI_SUGGEST_API_KEY, process.env.LLM_API_KEY]);
  if (!apiKey) return null;
  const baseUrl = firstNonEmpty(
    [process.env.AI_SUGGEST_BASE_URL, process.env.LLM_BASE_URL],
    DEFAULT_BASE_URL,
  ).replace(/\/+$/, "");
  const model = firstNonEmpty([process.env.AI_SUGGEST_MODEL, process.env.LLM_MODEL], DEFAULT_MODEL);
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
  const fields = ALLOWED_TARGETS[target];
  return fields ? fields.includes(field) : false;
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
- NO inventes datos. Todo hecho del valor propuesto debe estar ya en el snapshot: no añadas cifras ni cantidades (tampoco «20+», porcentajes ni años), resultados o impactos («optimizó», «redujo», «usado en planta»), métricas o KPIs, herramientas, empresas, proyectos ni fuentes de financiamiento que no figuren textualmente. No atribuyas un trabajo a otro proyecto u organización.
- Si un texto mejoraría con un dato que no está, NO lo inventes: propón solo redacción/formato y escribe en rationale qué dato debería aportar Pablo.
- Respeta la voz en primera persona y el tono personal; no conviertas un relato en una lista de logros ni exageres («dominar», «experto»).
- Las propuestas con cifras o siglas que no existan en el snapshot se descartan automáticamente.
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
  const isObject = value !== null && typeof value === "object";
  return isObject && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

function asTrimmedString(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (trimmed.length === 0 || trimmed.length > max) return null;
  return trimmed;
}

function isPositiveRowId(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 1;
}

function asTargetId(value: unknown, target: string): number | null {
  if (target === "settings") return 1;
  return isPositiveRowId(value) && value <= 1_000_000 ? value : null;
}

function extractJsonArray(rawText: string): unknown[] | null {
  const start = rawText.indexOf("[");
  const end = rawText.lastIndexOf("]");
  if (start === -1 || end <= start) return null;
  try {
    const parsed: unknown = JSON.parse(rawText.slice(start, end + 1));
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

type TargetSpec = { kind: SuggestionKind; target: string; field: string; targetId: number };

function parseAllowedTarget(
  record: Record<string, unknown>,
): { target: string; field: string } | null {
  const target = asTrimmedString(record.target, 40);
  const field = asTrimmedString(record.field, 60);
  if (!target || !field) return null;
  return isAllowedField(target, field) ? { target, field } : null;
}

function parseTargetSpec(record: Record<string, unknown>): TargetSpec | null {
  if (!SUGGESTION_KINDS.includes(record.kind as SuggestionKind)) return null;
  const pair = parseAllowedTarget(record);
  if (!pair) return null;
  const targetId = asTargetId(record.targetId, pair.target);
  if (targetId === null) return null;
  return { kind: record.kind as SuggestionKind, ...pair, targetId };
}

type CopySpec = { title: string; rationale: string; suggestedValue: string };

function parseCopySpec(record: Record<string, unknown>): CopySpec | null {
  const title = asTrimmedString(record.title, 160);
  const rationale = asTrimmedString(record.rationale, 600);
  const suggestedValue = asTrimmedString(record.suggestedValue, MAX_VALUE_LENGTH);
  if (!title || !rationale || !suggestedValue) return null;
  return { title, rationale, suggestedValue };
}

function readUnchangedCurrent(
  byKey: Map<string, string>,
  spec: TargetSpec,
  suggestedValue: string,
): string | null {
  const currentValue = byKey.get(snapshotKey(spec.target, spec.targetId, spec.field));
  if (currentValue === undefined) return null;
  return suggestedValue === currentValue.trim() ? null : currentValue;
}

// ── Guardia anti-invención ───────────────────────────────────────────────────
// Un «token factual» es una palabra con dígitos (cifras, años, «20+», «4,5»)
// o con 3+ mayúsculas (siglas y nombres técnicos: KPIs, CODELCO, OpenFOAM).
// Las siglas de dos letras (IA, TI) se toleran: son vocabulario común.
const WORD = /[\p{L}\p{N}]+(?:[.,]\p{N}+)*\+?/gu;

function isFactToken(word: string): boolean {
  if (/\p{N}/u.test(word)) return true;
  return (word.match(/\p{Lu}/gu)?.length ?? 0) >= 3;
}

/** Tokens factuales de un texto, normalizados a minúsculas. */
export function factTokens(text: string): string[] {
  return (text.match(WORD) ?? []).filter(isFactToken).map((word) => word.toLowerCase());
}

/** Todo lo que se puede citar: los tokens de cualquier valor del snapshot. */
export function buildFactCorpus(snapshot: ContentSnapshot): Set<string> {
  return new Set(
    snapshot.flatMap((entry) => (entry.value.match(WORD) ?? []).map((w) => w.toLowerCase())),
  );
}

/** Cifras o siglas del valor propuesto que no aparecen en ningún texto del sitio. */
export function unsupportedFacts(suggestedValue: string, corpus: Set<string>): string[] {
  return factTokens(suggestedValue).filter((token) => !corpus.has(token));
}

type ParseContext = { byKey: Map<string, string>; corpus: Set<string> };

/** Forma válida (destino permitido + textos) de un ítem crudo, o null. */
function parseShape(item: unknown): { spec: TargetSpec; copy: CopySpec } | null {
  const record = asRecord(item);
  if (!record) return null;
  const spec = parseTargetSpec(record);
  const copy = parseCopySpec(record);
  return spec && copy ? { spec, copy } : null;
}

/** Valida un ítem crudo del LLM contra el snapshot. null = descartado. */
function parseOne(item: unknown, context: ParseContext): ParsedSuggestion | null {
  const shape = parseShape(item);
  if (!shape) return null;
  const { spec, copy } = shape;
  if (unsupportedFacts(copy.suggestedValue, context.corpus).length > 0) return null;
  const currentValue = readUnchangedCurrent(context.byKey, spec, copy.suggestedValue);
  return currentValue === null ? null : { ...spec, ...copy, currentValue };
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
  const items = extractJsonArray(rawText);
  if (!items) return { suggestions: [], rejected: 1 };

  const max = options.max ?? MAX_SUGGESTIONS;
  const byKey = new Map(
    snapshot.map((entry) => [snapshotKey(entry.target, entry.targetId, entry.field), entry.value]),
  );
  return collectUniqueSuggestions(items, { byKey, corpus: buildFactCorpus(snapshot) }, max);
}

function acceptUniqueSuggestion(
  item: unknown,
  context: ParseContext,
  seen: Set<string>,
): ParsedSuggestion | null {
  const suggestion = parseOne(item, context);
  if (!suggestion) return null;
  const key = pendingKey(suggestion);
  if (seen.has(key)) return null;
  seen.add(key);
  return suggestion;
}

function collectUniqueSuggestions(
  items: unknown[],
  context: ParseContext,
  max: number,
): { suggestions: ParsedSuggestion[]; rejected: number } {
  const suggestions: ParsedSuggestion[] = [];
  const seen = new Set<string>();
  let rejected = 0;

  for (const item of items) {
    if (suggestions.length >= max) break;
    const accepted = acceptUniqueSuggestion(item, context, seen);
    if (accepted) suggestions.push(accepted);
    else rejected += 1;
  }
  return { suggestions, rejected };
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

function extractFirstChoiceMessage(data: unknown): Record<string, unknown> | null {
  const root = asRecord(data);
  if (!root || !Array.isArray(root.choices)) return null;
  const first = asRecord(root.choices[0]);
  return first ? asRecord(first.message) : null;
}

function extractCompletionText(data: unknown): string | null {
  const message = extractFirstChoiceMessage(data);
  if (!message || typeof message.content !== "string") return null;
  const trimmed = message.content.trim();
  return trimmed || null;
}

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
    return extractCompletionText(await response.json());
  } catch {
    return null;
  }
}
