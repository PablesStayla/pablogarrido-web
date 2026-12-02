"use client";

import { useState, useTransition } from "react";
import { PanelAiQuestion } from "@/components/admin/panel-ai-question";
import { Icon, icons } from "@/components/icons";
import { summarizeDashboardAction } from "@/lib/actions/ai-assist";
import type { DashboardSummaryOutcome } from "@/lib/assistant/admin-ai";

const ERROR_TEXT = {
  unconfigured: "La IA no está configurada (falta AI_SUGGEST_API_KEY o LLM_API_KEY).",
  failed: "El proveedor de IA no respondió. Inténtalo de nuevo en un momento.",
} as const;

function SummaryResult({ outcome }: { outcome: DashboardSummaryOutcome | null }) {
  if (!outcome) return null;
  if (!outcome.ok) {
    return (
      <p role="alert" className="mt-4 text-xs text-signal">
        {ERROR_TEXT[outcome.error]}
      </p>
    );
  }
  return <p className="mt-4 text-sm leading-relaxed whitespace-pre-line">{outcome.text}</p>;
}

/** Resumen operativo bajo demanda: solo envía cifras agregadas, sin textos ni datos personales. */
export function DashboardAiSummary() {
  const [outcome, setOutcome] = useState<DashboardSummaryOutcome | null>(null);
  const [pending, start] = useTransition();

  return (
    <section className="mb-10 border border-line bg-bg p-5" aria-label="Resumen con IA">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-serif text-xl">Resumen con IA</h2>
        <button
          type="button"
          disabled={pending}
          onClick={() => start(async () => setOutcome(await summarizeDashboardAction()))}
          className="inline-flex min-h-11 items-center gap-1.5 border border-line px-3.5 text-xs text-accent transition-colors hover:border-accent disabled:opacity-60"
        >
          <Icon path={icons.sparkles} className="size-3.5" />
          {pending ? "Pensando…" : "Resumir el estado del panel"}
        </button>
      </div>
      <p className="mt-2 text-xs text-muted">
        Se envían solo cifras agregadas (conteos y montos), nunca mensajes ni datos personales.
      </p>
      <div aria-live="polite">
        <SummaryResult outcome={outcome} />
      </div>
      <PanelAiQuestion />
    </section>
  );
}
