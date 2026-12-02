/**
 * Recuperación semántica (RAG) del asistente IA.
 *
 * - Coseno por fuerza bruta en memoria (decenas de chunks → microsegundos).
 * - Sin extensiones externas: la tabla `assistant_chunks` guarda `double precision[]`.
 * - Cualquier fallo se traduce a `null`/`[]`: el sitio sigue funcionando
 *   (cae a la recuperación local / brief sin contexto).
 * - Las fuentes citadas son el `locator` público de cada chunk (p. ej. /proyectos).
 */

/** Shape mínimo de consulta que necesita el recuperador (el Pool real de pg lo satisface estructuralmente). */
export interface RagQueryable {
  query(text: string): Promise<{ rows: Record<string, unknown>[] }>;
}

export interface RagHit {
  kind: string;
  locator: string;
  title: string;
  body: string;
  score: number;
}

const TOP_K = 4;
const MIN_SCORE = 0.2;
const CURRENT_PAGE_BOOST = 0.12;

function dotAndNorms(a: number[], b: number[]): { dot: number; normA: number; normB: number } {
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i += 1) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  return { dot, normA, normB };
}

export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length !== b.length || a.length === 0) return Number.NaN;
  const { dot, normA, normB } = dotAndNorms(a, b);
  if (normA === 0 || normB === 0) return Number.NaN;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

interface ChunkRow {
  kind: string;
  locator: string;
  title: string;
  body: string;
  embedding: unknown;
}

function finiteOrNull(numbers: number[]): number[] | null {
  return numbers.every((n) => Number.isFinite(n)) ? numbers : null;
}

/** Arreglo de PostgreSQL en texto: "{1,2}" (o "1,2"). */
function parsePgArrayText(value: string): number[] | null {
  const inner = value.trim().replace(/^\{|\}$/g, "");
  if (!inner) return null;
  return finiteOrNull(inner.split(",").map((part) => Number(part)));
}

function coerceEmbedding(value: unknown): number[] | null {
  // node-pg devuelve double precision[] como number[]; pero si algún pool
  // devolviera texto ("{1,2}") o JSON string, lo parseamos defensivamente.
  if (Array.isArray(value)) return finiteOrNull(value.map(Number));
  if (typeof value === "string") return parsePgArrayText(value);
  return null;
}

function normalizeRoute(route: string): string {
  return route.split(/[?#]/)[0].replace(/\/+$/, "").toLowerCase() || "/";
}

function pageBoost(locator: string, currentPage?: string): number {
  if (!currentPage || currentPage === "/") return 0;
  return normalizeRoute(locator) === normalizeRoute(currentPage) ? CURRENT_PAGE_BOOST : 0;
}

function scoreRow(
  row: ChunkRow,
  questionEmbedding: number[],
  minScore: number,
  currentPage?: string,
): RagHit | null {
  const embedding = coerceEmbedding(row.embedding);
  if (!embedding || embedding.length !== questionEmbedding.length) return null;
  const rawScore = cosineSimilarity(questionEmbedding, embedding);
  if (!Number.isFinite(rawScore) || rawScore < minScore) return null;
  const score = Math.min(1, rawScore + pageBoost(row.locator, currentPage));
  return { kind: row.kind, locator: row.locator, title: row.title, body: row.body, score };
}

function collectRagHits(
  rows: ChunkRow[],
  questionEmbedding: number[],
  minScore: number,
  currentPage?: string,
): RagHit[] {
  const scored: RagHit[] = [];
  for (const row of rows) {
    const hit = scoreRow(row, questionEmbedding, minScore, currentPage);
    if (hit) scored.push(hit);
  }
  return scored.sort((a, b) => b.score - a.score);
}

export type RetrieveOptions = { topK?: number; minScore?: number; currentPage?: string };

export async function retrieveRagChunks(
  pool: RagQueryable,
  questionEmbedding: number[],
  { topK = TOP_K, minScore = MIN_SCORE, currentPage }: RetrieveOptions = {},
): Promise<RagHit[]> {
  const result = await pool.query(
    "select kind, locator, title, body, embedding from assistant_chunks",
  );
  const queryNorm = Math.sqrt(questionEmbedding.reduce((sum, x) => sum + x * x, 0));
  if (queryNorm === 0) return [];
  const scored = collectRagHits(
    result.rows as unknown as ChunkRow[],
    questionEmbedding,
    minScore,
    currentPage,
  );
  return scored.slice(0, topK);
}

/** Bloque de contexto listo para el brief del LLM, numerado para citas. */
export function formatRagContext(hits: RagHit[]): string {
  return hits.map((hit, i) => `[${i + 1}] ${hit.title} (${hit.locator})\n${hit.body}`).join("\n\n");
}

/** Rutas únicas en el orden de los mejores hits (para la línea de fuentes). */
export function ragSources(hits: RagHit[]): string[] {
  const seen = new Set<string>();
  for (const hit of hits) seen.add(hit.locator);
  return [...seen];
}
