import { getDb } from "@/db";
import { generateAiSuggestions } from "@/lib/ai-suggestions";
import { suggestionsConfigured } from "@/lib/assistant/suggest";
import { verifyCronRequest } from "@/lib/cron-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

/**
 * Cron semanal (apps/admin/vercel.json, lunes 07:07 UTC): analiza el contenido
 * publicado y genera propuestas editoriales en `ai_suggestions` (estado
 * `pending`). NUNCA modifica contenido: una persona las revisa y aplica en
 * /admin/sugerencias.
 */
export async function GET(request: Request) {
  const denied = verifyCronRequest(request);
  if (denied) return denied;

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
