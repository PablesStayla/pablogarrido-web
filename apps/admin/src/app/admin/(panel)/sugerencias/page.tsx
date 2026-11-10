import type { Metadata } from "next";
import { ConfirmButton } from "@/components/admin/confirm-button";
import { SubmitButton } from "@/components/admin/submit-button";
import { PageHeader } from "@/components/admin/ui";
import {
  applySuggestionAction,
  generateSuggestions,
  rejectSuggestionAction,
} from "@/lib/actions/suggestions";
import { requireAdminPage } from "@/lib/admin-session";
import { suggestionsConfigured } from "@/lib/assistant/suggest";
import { formatChileDateTime } from "@/lib/chile-time";
import { adminListSuggestions } from "@/lib/data";

export const metadata: Metadata = {
  title: "Mejora IA",
  robots: { index: false },
};

const KIND_LABEL: Record<string, string> = {
  seo: "SEO",
  copy: "Texto",
  structure: "Estructura",
  quality: "Calidad",
};

const TARGET_LABEL: Record<string, string> = {
  settings: "Ajustes del sitio",
  projects: "Proyecto",
  courses: "Curso",
  templates: "Plantilla",
  experience: "Experiencia",
  education: "Formación",
  certifications: "Certificación",
  skills: "Habilidad",
  languages: "Idioma",
};

function targetLabel(target: string, targetId: number) {
  const base = TARGET_LABEL[target] ?? target;
  return target === "settings" ? base : `${base} #${targetId}`;
}

function banner(params: Record<string, string | undefined>) {
  if (params.generated !== undefined) {
    const n = Number(params.generated);
    return {
      tone: "ok" as const,
      text:
        n > 0
          ? `${n} sugerencia${n === 1 ? "" : "s"} lista${n === 1 ? "" : "s"} para revisar abajo.`
          : "Sin propuestas nuevas (el contenido ya está en buen estado o todo coincide con pendientes).",
    };
  }
  if (params.applied) return { tone: "ok" as const, text: "Sugerencia aplicada y publicada." };
  if (params.rejected) return { tone: "ok" as const, text: "Sugerencia descartada." };
  if (params.stale)
    return {
      tone: "warn" as const,
      text: "El contenido cambió desde que se generó la propuesta; se marcó como obsoleta y no se aplicó.",
    };
  if (params.error === "unconfigured")
    return {
      tone: "warn" as const,
      text: "El asistente IA no está configurado: define AI_SUGGEST_API_KEY (o LLM_API_KEY) en este proyecto.",
    };
  if (params.error)
    return {
      tone: "error" as const,
      text: "No se pudo completar la operación. Revisa los logs y reintenta.",
    };
  return null;
}

export default async function AdminSuggestionsPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | undefined }>;
}) {
  await requireAdminPage();
  const params = await searchParams;
  const configured = suggestionsConfigured();
  // Si la tabla ai_suggestions aún no existe (migración 0005 pendiente), el
  // panel muestra un aviso accionable en lugar de un 500.
  let pending: Awaited<ReturnType<typeof adminListSuggestions>> = [];
  let recentPool: Awaited<ReturnType<typeof adminListSuggestions>> = [];
  let migrationMissing = false;
  try {
    const [pendingRows, appliedRows, rejectedRows] = await Promise.all([
      adminListSuggestions("pending", 50),
      adminListSuggestions("applied", 5),
      adminListSuggestions("rejected", 5),
    ]);
    pending = pendingRows;
    recentPool = [...appliedRows, ...rejectedRows];
  } catch (error) {
    console.error(
      JSON.stringify({
        level: "error",
        msg: "ai suggestions read failed",
        err: error instanceof Error ? error.message.slice(0, 300) : String(error),
      }),
    );
    migrationMissing = true;
  }
  const bannerState = banner(params);
  const recent = [...recentPool]
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
    .slice(0, 5);

  return (
    <>
      <PageHeader
        title="Mejora IA"
        description="El asistente propone cambios de contenido/SEO sobre lo publicado. Nada se publica sin tu aprobación."
      >
        {configured ? (
          <form action={generateSuggestions}>
            <SubmitButton variant="ghost">Generar propuestas con IA</SubmitButton>
          </form>
        ) : null}
      </PageHeader>

      {migrationMissing ? (
        <p className="mb-6 border border-amber-500/40 bg-amber-500/5 px-4 py-3 text-sm text-amber-800">
          No se pudo leer <code>ai_suggestions</code>. Si acabas de actualizar el panel, aplica la
          migración <code>0005_ai_suggestions.sql</code> en la base de datos (ver DEPLOY.md →
          Migraciones) y recarga.
        </p>
      ) : null}

      {bannerState ? (
        <p
          role="status"
          className={`mb-6 border px-4 py-3 text-sm ${
            bannerState.tone === "error"
              ? "border-accent/50 bg-accent/5 text-accent"
              : bannerState.tone === "warn"
                ? "border-amber-500/40 bg-amber-500/5 text-amber-700"
                : "border-accent/30 bg-accent/5 text-accent"
          }`}
        >
          {bannerState.text}
        </p>
      ) : null}

      {!configured ? (
        <section className="mb-8 border border-amber-500/40 bg-amber-500/5 p-5 text-sm text-amber-800">
          <h2 className="font-medium">Asistente no configurado</h2>
          <p className="mt-2">
            Para generar propuestas define en el proyecto <strong>admin</strong> (Vercel → Settings
            → Environment Variables, Production) una de estas opciones y redespliega:
          </p>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            <li>
              <code>LLM_API_KEY</code> — reutiliza el proveedor del chat/RAG (Gemini por defecto;
              también OpenAI/Groq con <code>LLM_BASE_URL</code>/<code>LLM_MODEL</code>).
            </li>
            <li>
              <code>AI_SUGGEST_API_KEY</code> + <code>AI_SUGGEST_BASE_URL</code> +{" "}
              <code>AI_SUGGEST_MODEL</code> — proveedor independiente solo para este asistente (p.
              ej. NVIDIA NIM: <code>https://integrate.api.nvidia.com/v1</code> y un modelo del
              catálogo, ej. Llama/DeepSeek).
            </li>
          </ul>
          <p className="mt-2">
            Sin clave, la página sigue funcionando (puedes revisar el historial) pero no se generan
            propuestas.
          </p>
        </section>
      ) : null}

      {pending.length === 0 ? (
        <p className="border border-line bg-bg p-6 text-sm text-muted">
          Sin propuestas pendientes. Usa «Generar propuestas con IA» o espera al informe semanal
          automático (cada lunes 07:07 UTC, solo si el asistente está configurado).
        </p>
      ) : (
        <ul className="space-y-5">
          {pending.map((suggestion) => (
            <li key={suggestion.id} className="border border-line bg-bg">
              <div className="flex flex-wrap items-center gap-2 border-b border-line px-5 py-3 text-xs">
                <span className="border border-accent/40 bg-accent/5 px-2 py-0.5 text-accent uppercase tracking-wider">
                  {KIND_LABEL[suggestion.kind] ?? suggestion.kind}
                </span>
                <span className="text-muted">
                  {targetLabel(suggestion.target, suggestion.targetId)} ·{" "}
                  <code className="text-[11px]">{suggestion.field}</code>
                </span>
                <span className="ml-auto text-muted">
                  {formatChileDateTime(suggestion.createdAt)}
                </span>
              </div>
              <div className="px-5 py-4">
                <h2 className="font-medium">{suggestion.title}</h2>
                <p className="mt-1 text-sm text-muted">{suggestion.rationale}</p>
                <div className="mt-4 grid gap-3 md:grid-cols-2">
                  <div className="border border-line">
                    <p className="border-b border-line px-3 py-1.5 text-[11px] font-medium uppercase tracking-wider text-muted">
                      Actual
                    </p>
                    <p className="max-h-56 overflow-y-auto whitespace-pre-wrap break-words px-3 py-2 text-xs text-muted">
                      {suggestion.currentValue}
                    </p>
                  </div>
                  <div className="border border-accent/40">
                    <p className="border-b border-accent/30 bg-accent/5 px-3 py-1.5 text-[11px] font-medium uppercase tracking-wider text-accent">
                      Propuesto
                    </p>
                    <p className="max-h-56 overflow-y-auto whitespace-pre-wrap break-words px-3 py-2 text-xs">
                      {suggestion.suggestedValue}
                    </p>
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 border-t border-line px-5 py-3">
                <form action={applySuggestionAction}>
                  <input type="hidden" name="id" value={suggestion.id} />
                  <SubmitButton variant="solid">Aplicar y publicar</SubmitButton>
                </form>
                <form action={rejectSuggestionAction}>
                  <input type="hidden" name="id" value={suggestion.id} />
                  <ConfirmButton message="¿Descartar esta propuesta?">Descartar</ConfirmButton>
                </form>
                <p className="ml-auto text-[11px] text-muted">
                  Aplicar publica el cambio y lo registra en Auditoría.
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}

      {recent.length > 0 ? (
        <section className="mt-10">
          <h2 className="text-xs font-medium uppercase tracking-wider text-muted">
            Resueltas recientemente
          </h2>
          <ul className="mt-3 divide-y divide-line border border-line bg-bg text-sm">
            {recent.map((suggestion) => (
              <li key={suggestion.id} className="flex flex-wrap items-center gap-3 px-4 py-2.5">
                <span
                  className={`text-[11px] uppercase tracking-wider ${
                    suggestion.status === "applied" ? "text-accent" : "text-muted"
                  }`}
                >
                  {suggestion.status === "applied" ? "Aplicada" : "Descartada"}
                </span>
                <span className="min-w-0 flex-1 truncate">{suggestion.title}</span>
                <span className="text-xs text-muted">
                  {targetLabel(suggestion.target, suggestion.targetId)} · {suggestion.field} ·{" "}
                  {formatChileDateTime(suggestion.resolvedAt ?? suggestion.createdAt)}
                  {suggestion.resolvedBy ? ` · ${suggestion.resolvedBy}` : ""}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </>
  );
}
