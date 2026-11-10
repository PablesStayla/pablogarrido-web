import { timingSafeEqual } from "node:crypto";
import { getDb } from "@/db";
import { reindexAssistant } from "@/lib/assistant/reindex";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

/**
 * Cron diario (apps/admin/vercel.json): reingesta el corpus del asistente RAG
 * leyendo lo publicado en la BD (settings, experiencia, educación, proyectos,
 * skills, idiomas, certificaciones, cursos y plantillas publicadas). Idempotente
 * y transaccional — si los embeddings fallan, la tabla queda intacta.
 *
 * Mismo patrón que purge-analytics: Vercel adjunta
 * `Authorization: Bearer $CRON_SECRET`; el proxy del panel (/admin/:path*) no
 * cubre /api: la defensa aquí es el secreto, comparado en tiempo constante.
 * Sin LLM_API_KEY responde 503 con instrucciones y no toca nada.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    return Response.json({ error: "cron no configurado" }, { status: 503 });
  }
  const authorization = request.headers.get("authorization") ?? "";
  const expected = Buffer.from(`Bearer ${secret}`);
  const actual = Buffer.from(authorization);
  const authorized = actual.length === expected.length && timingSafeEqual(actual, expected);
  if (!authorized) {
    return Response.json({ error: "no autorizado" }, { status: 401 });
  }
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
