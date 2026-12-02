"use client";

import { useState, useTransition } from "react";
import { Icon, icons } from "@/components/icons";
import { assistMessageAction } from "@/lib/actions/ai-assist";
import type { MessageAssistOutcome } from "@/lib/assistant/admin-ai";

const ERROR_TEXT: Record<"unconfigured" | "failed" | "invalid", string> = {
  unconfigured: "La IA no está configurada (falta AI_SUGGEST_API_KEY o LLM_API_KEY).",
  failed: "El proveedor de IA no respondió. Inténtalo de nuevo en un momento.",
  invalid: "La IA devolvió una respuesta inesperada. Inténtalo de nuevo.",
};

function AssistResult({
  outcome,
  email,
  subject,
}: {
  outcome: MessageAssistOutcome;
  email: string;
  subject: string;
}) {
  if (!outcome.ok) {
    return (
      <p role="alert" className="text-xs text-signal">
        {ERROR_TEXT[outcome.error]}
      </p>
    );
  }
  const mailto = `mailto:${email}?subject=${subject}&body=${encodeURIComponent(outcome.draftReply)}`;
  return (
    <div className="space-y-3 text-sm">
      <p>
        <span className="text-xs tracking-wider text-muted uppercase">Resumen</span>
        <br />
        {outcome.summary}
      </p>
      <p>
        <span className="text-xs tracking-wider text-muted uppercase">Borrador de respuesta</span>
        <br />
        <span className="whitespace-pre-line text-muted">{outcome.draftReply}</span>
      </p>
      <a
        href={mailto}
        className="inline-flex items-center gap-1.5 border border-line px-3 py-1.5 text-xs text-accent transition-colors hover:border-accent"
      >
        <Icon path={icons.send} className="size-3.5" />
        Abrir borrador en mi correo
      </a>
    </div>
  );
}

/** Panel «Resumir con IA»: propone resumen y borrador; no envía nada. */
export function MessageAiAssist({
  id,
  email,
  subject,
}: {
  id: number;
  email: string;
  subject: string;
}) {
  const [outcome, setOutcome] = useState<MessageAssistOutcome | null>(null);
  const [pending, start] = useTransition();

  return (
    <div className="mt-4 border-t border-line pt-4">
      <button
        type="button"
        disabled={pending}
        onClick={() => start(async () => setOutcome(await assistMessageAction(id)))}
        className="inline-flex items-center gap-1.5 border border-line px-3 py-1.5 text-xs text-muted transition-colors hover:border-accent hover:text-accent disabled:opacity-60"
      >
        <Icon path={icons.sparkles} className="size-3.5" />
        {pending ? "Pensando…" : "Resumir y proponer respuesta (IA)"}
      </button>
      <p className="mt-2 text-[10px] text-muted">
        Se envía solo el texto del mensaje al proveedor de IA, sin nombre ni correo. Revisa el
        borrador antes de enviarlo.
      </p>
      {outcome ? (
        <div className="mt-3" aria-live="polite">
          <AssistResult outcome={outcome} email={email} subject={subject} />
        </div>
      ) : null}
    </div>
  );
}
