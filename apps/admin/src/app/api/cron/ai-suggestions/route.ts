import { timingSafeEqual } from "node:crypto";
import { getDb } from "@/db";
import { generateAiSuggestions } from "@/lib/ai-suggestions";
import { suggestionsConfigured } from "@/lib/assistant/suggest";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

/**
 * Cron semanal (apps/admin/vercel.json, lunes 07:07 UTC): analiza el contenido
 * publicado y genera propuestas editoriales en `ai_suggestions` (estado
 * `pending`). NUNCA modifica contenido: una persona las revisa y aplica en
 * /admin/sugerencias. Mismo patrón de defensa que purge-analytics /
 * reindex-assistant: Bearer $CRON_SECRET en tiempo constante; sin proveedor
 * LLM configurado responde 503 con instrucciones y no toca nada.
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
  if (!suggestionsConfigured()) {
    return Response.json(
      {
        error:
          "asistente IA no configurado: define AI_SUGGEST_API_KEY (+AI_SUGGEST_BASE_URL/AI_SUGGEST_MODEL para p. ej. NVIDIA NIM) o LLM_API_KEY en el proyecto admin; el panel /admin/sugerencias sigue funcionando sin ellas",
      },
      { status: 503 },
    );
  }

  try {
    const db = await getDb();
    const result = await generateAiSuggestions(db, {
      log: (message) => console.log(JSON.stringify({ level: "info", msg: message })),
    });
    console.log(
      JSON.stringify({ level: "info", msg: "ai suggestions generated", created: result.created }),
    );
    return Response.json({ ok: true, created: result.created, rejected: result.rejected });
  } catch (error) {
    console.error(
      JSON.stringify({
        level: "error",
        msg: "ai suggestions failed",
        err: error instanceof Error ? error.message.slice(0, 300) : String(error),
      }),
    );
    return Response.json({ error: "generación fallida" }, { status: 500 });
  }
}
