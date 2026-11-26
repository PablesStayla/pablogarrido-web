/**
 * Núcleo compartido de la reingesta del corpus RAG (CLI `ingest:assistant` y
 * el cron `/api/cron/reindex-assistant` del panel admin).
 *
 * Garantías:
 * - Los embeddings se calculan ANTES de tocar la tabla; si fallan,
 *   `assistant_chunks` queda intacta.
 * - Borra+reinserta en una sola transacción: nunca queda corpus a medias.
 * - Fuente por defecto: BD real (`--from-db`), fallback a semillas por
 *   sección; `source: "static"` reproduce el comportamiento anterior.
 */

import type { Db } from "@/db";
import { assistantChunks } from "@/db/schema";
import { buildCorpus } from "@/lib/assistant/corpus";
import { buildCorpusFromDb } from "@/lib/assistant/corpus-db";
import { embedTexts } from "@/lib/assistant/embed";

const BATCH = 8;

export type ReindexOptions = {
  /** "db" (por defecto) lee lo publicado en /admin; "static" usa las semillas. */
  source?: "db" | "static";
  /** Progreso legible; el CLI lo vuelca a stdout, el cron lo silencia. */
  log?: (message: string) => void;
};

export type ReindexResult = { chunks: number; source: "db" | "static" };

type CorpusChunk = Awaited<ReturnType<typeof buildCorpusFromDb>>[number];

async function loadCorpus(db: Db, source: "db" | "static"): Promise<CorpusChunk[]> {
  const corpus = source === "db" ? await buildCorpusFromDb(db) : buildCorpus();
  if (corpus.length === 0) throw new Error("corpus vacío — abortar reingesta");
  return corpus;
}

/** Embebe por lotes; si el proveedor devuelve otra cantidad, aborta antes de tocar la tabla. */
async function embedCorpus(
  corpus: CorpusChunk[],
  log: (message: string) => void,
): Promise<number[][]> {
  const embeddings: number[][] = [];
  for (let i = 0; i < corpus.length; i += BATCH) {
    const slice = corpus.slice(i, i + BATCH);
    const batch = await embedTexts(
      slice.map((chunk) => `${chunk.title}\n${chunk.body}`),
      "RETRIEVAL_DOCUMENT",
    );
    embeddings.push(...batch);
    log(`[reindex] embeddings ${embeddings.length}/${corpus.length}`);
  }
  if (embeddings.length !== corpus.length) {
    throw new Error(
      `embebidas ${embeddings.length} de ${corpus.length} — abortando sin tocar la tabla`,
    );
  }
  return embeddings;
}

export async function reindexAssistant(
  db: Db,
  options: ReindexOptions = {},
): Promise<ReindexResult> {
  const source = options.source ?? "db";
  const log = options.log ?? (() => {});
  const corpus = await loadCorpus(db, source);
  log(`[reindex] corpus construido (${source}): ${corpus.length} chunks`);
  const embeddings = await embedCorpus(corpus, log);

  await db.transaction(async (tx) => {
    await tx.delete(assistantChunks);
    await tx.insert(assistantChunks).values(
      corpus.map((chunk, index) => ({
        kind: chunk.kind,
        locator: chunk.locator,
        title: chunk.title,
        body: chunk.body,
        embedding: embeddings[index],
      })),
    );
  });

  return { chunks: corpus.length, source };
}
