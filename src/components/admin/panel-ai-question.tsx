"use client";

import { useState, useTransition } from "react";
import { askPanelAction } from "@/lib/actions/ai-assist";
import type { PanelAnswerOutcome } from "@/lib/assistant/admin-ai";

const ERROR_TEXT = {
  unconfigured: "La IA no está configurada (falta AI_SUGGEST_API_KEY o LLM_API_KEY).",
  failed: "El proveedor de IA no respondió. Inténtalo de nuevo en un momento.",
  empty: "Escribe una pregunta.",
} as const;

function Answer({ outcome }: { outcome: PanelAnswerOutcome | null }) {
  if (!outcome) return null;
  if (!outcome.ok) {
    return (
      <p role="alert" className="mt-3 text-xs text-signal">
        {ERROR_TEXT[outcome.error]}
      </p>
    );
  }
  return <p className="mt-3 text-sm leading-relaxed whitespace-pre-line">{outcome.text}</p>;
}

/** Pregunta en lenguaje natural sobre el panel. Solo lectura: no ejecuta acciones. */
export function PanelAiQuestion() {
  const [question, setQuestion] = useState("");
  const [outcome, setOutcome] = useState<PanelAnswerOutcome | null>(null);
  const [pending, start] = useTransition();

  return (
    <form
      className="mt-5 border-t border-line pt-4"
      onSubmit={(event) => {
        event.preventDefault();
        start(async () => setOutcome(await askPanelAction(question)));
      }}
    >
      <label htmlFor="panel-ai-question" className="text-xs tracking-wider text-muted uppercase">
        Pregunta sobre el panel
      </label>
      <div className="mt-1.5 flex flex-wrap gap-2">
        <input
          id="panel-ai-question"
          value={question}
          maxLength={500}
          onChange={(event) => setQuestion(event.target.value)}
          placeholder="¿Qué debería revisar primero hoy?"
          className="min-h-11 min-w-0 flex-1 border border-line bg-bg px-3 text-sm text-ink focus:border-accent"
        />
        <button
          type="submit"
          disabled={pending || !question.trim()}
          className="min-h-11 border border-line px-3.5 text-xs text-accent transition-colors hover:border-accent disabled:opacity-60"
        >
          {pending ? "Pensando…" : "Preguntar"}
        </button>
      </div>
      <p className="mt-1.5 text-[10px] text-muted">
        Solo lectura: responde con cifras agregadas y la actividad reciente (sin detalles ni
        correos). No ejecuta acciones.
      </p>
      <div aria-live="polite">
        <Answer outcome={outcome} />
      </div>
    </form>
  );
}
