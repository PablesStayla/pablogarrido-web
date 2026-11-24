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

type SuggestionItem = Awaited<ReturnType<typeof adminListSuggestions>>[number];
type BannerState = { tone: "ok" | "warn" | "error"; text: string };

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

const BANNER_TONES: Record<BannerState["tone"], string> = {
  error: "border-accent/50 bg-accent/5 text-accent",
  warn: "border-amber-500/40 bg-amber-500/5 text-amber-700",
  ok: "border-accent/30 bg-accent/5 text-accent",
};

function targetLabel(target: string, targetId: number) {
  const base = TARGET_LABEL[target] ?? target;
  return target === "settings" ? base : `${base} #${targetId}`;
}

function generatedBannerText(rawCount: string): string {
  const n = Number(rawCount);
  if (n <= 0) {
    return "Sin propuestas nuevas (el contenido ya está en buen estado o todo coincide con pendientes).";
  }
  const suffix = n === 1 ? "" : "s";
  return `${n} sugerencia${suffix} lista${suffix} para revisar abajo.`;
}

function errorBanner(code: string): BannerState {
  if (code === "unconfigured") {
    return {
      tone: "warn",
      text: "El asistente IA no está configurado: define AI_SUGGEST_API_KEY (o LLM_API_KEY) en este proyecto.",
    };
  }
  return {
    tone: "error",
    text: "No se pudo completar la operación. Revisa los logs y reintenta.",
  };
}

const STATIC_BANNERS: ReadonlyArray<[string, BannerState]> = [
  ["applied", { tone: "ok", text: "Sugerencia aplicada y publicada." }],
  ["rejected", { tone: "ok", text: "Sugerencia descartada." }],
  [
    "stale",
    {
      tone: "warn",
      text: "El contenido cambió desde que se generó la propuesta; se marcó como obsoleta y no se aplicó.",
    },
  ],
];

function resolveBanner(params: Record<string, string | undefined>): BannerState | null {
  if (params.generated !== undefined) {
    return { tone: "ok", text: generatedBannerText(params.generated) };
  }
  const matched = STATIC_BANNERS.find(([key]) => Boolean(params[key]));
  if (matched) return matched[1];
  return params.error ? errorBanner(params.error) : null;
}

async function loadSuggestionsData(): Promise<{
  pending: SuggestionItem[];
  recent: SuggestionItem[];
  migrationMissing: boolean;
}> {
  try {
    const [pending, appliedRows, rejectedRows] = await Promise.all([
      adminListSuggestions("pending", 50),
      adminListSuggestions("applied", 5),
      adminListSuggestions("rejected", 5),
    ]);
    const recent = [...appliedRows, ...rejectedRows]
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, 5);
    return { pending, recent, migrationMissing: false };
  } catch (error) {
    console.error(
      JSON.stringify({
        level: "error",
        msg: "ai suggestions read failed",
        err: error instanceof Error ? error.message.slice(0, 300) : String(error),
      }),
    );
    return { pending: [], recent: [], migrationMissing: true };
  }
}

function UnconfiguredNotice() {
  return (
    <section className="mb-8 border border-amber-500/40 bg-amber-500/5 p-5 text-sm text-amber-800">
      <h2 className="font-medium">Asistente no configurado</h2>
      <p className="mt-2">
        Para generar propuestas define en el proyecto <strong>admin</strong> (Vercel → Settings →
        Environment Variables, Production) una de estas opciones y redespliega:
      </p>
      <ul className="mt-2 list-disc space-y-1 pl-5">
        <li>
          <code>LLM_API_KEY</code> — reutiliza el proveedor del chat/RAG (Gemini por defecto;
          también OpenAI/Groq con <code>LLM_BASE_URL</code>/<code>LLM_MODEL</code>).
        </li>
        <li>
          <code>AI_SUGGEST_API_KEY</code> + <code>AI_SUGGEST_BASE_URL</code> +{" "}
          <code>AI_SUGGEST_MODEL</code> — proveedor independiente solo para este asistente (p. ej.
          NVIDIA NIM: <code>https://integrate.api.nvidia.com/v1</code> y un modelo del catálogo, ej.
          Llama/DeepSeek).
        </li>
      </ul>
      <p className="mt-2">
        Sin clave, la página sigue funcionando (puedes revisar el historial) pero no se generan
        propuestas.
      </p>
    </section>
  );
}

function PendingSuggestionCard({ suggestion }: { suggestion: SuggestionItem }) {
  return (
    <li className="border border-line bg-bg">
      <div className="flex flex-wrap items-center gap-2 border-b border-line px-5 py-3 text-xs">
        <span className="border border-accent/40 bg-accent/5 px-2 py-0.5 text-accent uppercase tracking-wider">
          {KIND_LABEL[suggestion.kind] ?? suggestion.kind}
        </span>
        <span className="text-muted">
          {targetLabel(suggestion.target, suggestion.targetId)} ·{" "}
          <code className="text-[11px]">{suggestion.field}</code>
        </span>
        <span className="ml-auto text-muted">{formatChileDateTime(suggestion.createdAt)}</span>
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
  );
}

function RecentSuggestionsList({ recent }: { recent: SuggestionItem[] }) {
  if (recent.length === 0) return null;
  return (
    <section className="mt-10">
      <h2 className="text-xs font-medium uppercase tracking-wider text-muted">
        Resueltas recientemente
      </h2>
      <ul className="mt-3 divide-y divide-line border border-line bg-bg text-sm">
        {recent.map((suggestion) => {
          const isApplied = suggestion.status === "applied";
          const when = formatChileDateTime(suggestion.resolvedAt ?? suggestion.createdAt);
          const actor = suggestion.resolvedBy ? ` · ${suggestion.resolvedBy}` : "";
          return (
            <li key={suggestion.id} className="flex flex-wrap items-center gap-3 px-4 py-2.5">
              <span
                className={`text-[11px] uppercase tracking-wider ${isApplied ? "text-accent" : "text-muted"}`}
              >
                {isApplied ? "Aplicada" : "Descartada"}
              </span>
              <span className="min-w-0 flex-1 truncate">{suggestion.title}</span>
              <span className="text-xs text-muted">
                {targetLabel(suggestion.target, suggestion.targetId)} · {suggestion.field} · {when}
                {actor}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function PendingSuggestionsSection({ pending }: { pending: SuggestionItem[] }) {
  if (pending.length === 0) {
    return (
      <p className="border border-line bg-bg p-6 text-sm text-muted">
        Sin propuestas pendientes. Usa «Generar propuestas con IA» o espera al informe semanal
        automático (cada lunes 07:07 UTC, solo si el asistente está configurado).
      </p>
    );
  }
  return (
    <ul className="space-y-5">
      {pending.map((suggestion) => (
        <PendingSuggestionCard key={suggestion.id} suggestion={suggestion} />
      ))}
    </ul>
  );
}

function MigrationMissingNotice({ visible }: { visible: boolean }) {
  if (!visible) return null;
  return (
    <p className="mb-6 border border-amber-500/40 bg-amber-500/5 px-4 py-3 text-sm text-amber-800">
      No se pudo leer <code>ai_suggestions</code>. Si acabas de actualizar el panel, aplica la
      migración <code>0005_ai_suggestions.sql</code> en la base de datos (ver DEPLOY.md →
      Migraciones) y recarga.
    </p>
  );
}

export default async function AdminSuggestionsPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | undefined }>;
}) {
  await requireAdminPage();
  const [params, data] = await Promise.all([searchParams, loadSuggestionsData()]);
  const configured = suggestionsConfigured();
  const bannerState = resolveBanner(params);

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
      <MigrationMissingNotice visible={data.migrationMissing} />
      {bannerState ? (
        <p
          role="status"
          className={`mb-6 border px-4 py-3 text-sm ${BANNER_TONES[bannerState.tone]}`}
        >
          {bannerState.text}
        </p>
      ) : null}
      {configured ? null : <UnconfiguredNotice />}
      <PendingSuggestionsSection pending={data.pending} />
      <RecentSuggestionsList recent={data.recent} />
    </>
  );
}
