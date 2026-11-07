/**
 * Reingesta del corpus del asistente IA (RAG).
 *
 * Uso:
 *   DATABASE_URL=postgresql://... pnpm ingest:assistant
 *   DATABASE_URL=... DATABASE_SSL_CA="$(cat ca.pem)" pnpm ingest:assistant
 *
 * - Requiere la migración 0002 aplicada (tabla assistant_chunks).
 * - Requiere LLM_API_KEY (Gemini/compatible) para los embeddings.
 * - Idempotente: borra y reinserta todos los chunks en una transacción.
 * - La web funciona sin correr esto: cae al brief sin contexto (y a recuperación local).
 *
 * Diagnóstico típico:
 * - "relation \"assistant_chunks\" does not exist" → aplica las migraciones primero
 *   (`DATABASE_MIGRATION_URL=... pnpm exec drizzle-kit migrate`).
 * - "embeddings HTTP 4xx" → LLM_API_KEY/LLM_BASE_URL mal apuntados.
 */
import { createHash } from "node:crypto";
import { Pool } from "pg";
import { buildCorpus } from "../src/lib/assistant/corpus";
import { embedTexts } from "../src/lib/assistant/embed";

const BATCH = 8;

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    console.error(`[ingest] falta ${name}. Define la variable y reintenta.`);
    process.exit(2);
  }
  return value;
}

async function main() {
  const databaseUrl = requireEnv("DATABASE_URL");
  requireEnv("LLM_API_KEY");

  const local = ["localhost", "127.0.0.1", "[::1]"].some((host) => databaseUrl.includes(host));
  const pool = new Pool({
    connectionString: databaseUrl,
    ssl: local ? false : { rejectUnauthorized: true, ca: process.env.DATABASE_SSL_CA || undefined },
    max: 1,
    connectionTimeoutMillis: 10_000,
    idleTimeoutMillis: 5_000,
  });

  try {
    const corpus = buildCorpus();
    console.log(`[ingest] corpus construido: ${corpus.length} chunks`);

    // Aviso temprano si la tabla no existe (código 42P01).
    await pool.query("select 1 from assistant_chunks limit 0");

    const embeddings: number[][] = [];
    for (let i = 0; i < corpus.length; i += BATCH) {
      const slice = corpus.slice(i, i + BATCH);
      const batch = await embedTexts(
        slice.map((chunk) => `${chunk.title}\n${chunk.body}`),
        "RETRIEVAL_DOCUMENT",
      );
      embeddings.push(...batch);
      console.log(`[ingest] embeddings ${embeddings.length}/${corpus.length}`);
    }

    if (embeddings.length !== corpus.length)
      throw new Error(
        `embebidas ${embeddings.length} de ${corpus.length} — abortando sin tocar la tabla`,
      );

    const client = await pool.connect();
    try {
      await client.query("begin");
      await client.query("truncate table assistant_chunks");
      for (let i = 0; i < corpus.length; i += 1) {
        const chunk = corpus[i];
        const embedding = embeddings[i];
        const fingerprint = createHash("sha256").update(chunk.body).digest("hex").slice(0, 16);
        await client.query(
          "insert into assistant_chunks (kind, locator, title, body, embedding) values ($1,$2,$3,$4,$5)",
          [chunk.kind, chunk.locator, chunk.title, chunk.body, embedding],
        );
        void fingerprint; // reservado para diffs incrementales futuros
      }
      await client.query("commit");
      const { rows } = await client.query("select count(*)::int as n from assistant_chunks");
      console.log(`[ingest] listo: ${rows[0].n} chunks vigentes en assistant_chunks`);
    } catch (error) {
      await client.query("rollback");
      throw error;
    } finally {
      client.release();
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`[ingest] falló: ${message}`);
    if (message.includes("assistant_chunks") && message.includes("does not exist"))
      console.error(
        "[ingest] aplica primero la migración 0002:\n  DATABASE_MIGRATION_URL=postgresql://… pnpm exec drizzle-kit migrate",
      );
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

void main();
