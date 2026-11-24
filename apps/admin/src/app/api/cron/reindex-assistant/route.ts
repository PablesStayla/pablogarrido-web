import { getDb } from "@/db";
import { reindexAssistant } from "@/lib/assistant/reindex";
import { verifyCronRequest } from "@/lib/cron-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

/**
 * Cron diario (apps/admin/vercel.json): reingesta el corpus del asistente RAG
 * leyendo lo publicado en la BD. Idempotente y transaccional.
 */
export async function GET(request: Request) {
  const denied = verifyCronRequest(request);
  if (denied) return denied;

  if (!process.env.LLM_API_KEY) {
    return Response.json(
      {
        error:
          "LLM_API_KEY no configurada en el proyecto admin; la reingesta sigue manual (`pnpm ingest:assistant`)",
      },
      { status: 503 },
    );
  }

  try {
    const db = await getDb();
    const result = await reindexAssistant(db, { source: "db" });
    console.log(
      JSON.stringify({ level: "info", msg: "assistant reindex complete", chunks: result.chunks }),
    );
    return Response.json({ ok: true, chunks: result.chunks });
  } catch (error) {
    console.error(
      JSON.stringify({ level: "error", msg: "assistant reindex failed", err: String(error) }),
    );
    return Response.json({ error: "reingesta fallida" }, { status: 500 });
  }
}
