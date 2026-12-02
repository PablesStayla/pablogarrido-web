"use client";

import { useRef, useState, useTransition } from "react";
import { Icon, icons } from "@/components/icons";
import { improveFieldAction } from "@/lib/actions/ai-assist";
import type { ImproveTextOutcome } from "@/lib/assistant/admin-ai";

const ERROR_TEXT = {
  unconfigured: "La IA no está configurada (falta AI_SUGGEST_API_KEY o LLM_API_KEY).",
  failed: "El proveedor de IA no respondió. Inténtalo de nuevo en un momento.",
  empty: "Escribe primero el texto que quieres mejorar.",
} as const;

type FieldControl = HTMLTextAreaElement | HTMLInputElement;

/** Busca el control del campo dentro del mismo formulario que el botón. */
function findControl(button: HTMLElement | null, name: string): FieldControl | null {
  const form = button?.closest("form");
  const control = form?.elements.namedItem(name);
  return control instanceof HTMLTextAreaElement || control instanceof HTMLInputElement
    ? control
    : null;
}

/** Escribe el valor y avisa a React/Form guard como si lo hubiera tecleado la persona. */
function writeControl(control: FieldControl, value: string) {
  const proto = control instanceof HTMLTextAreaElement ? HTMLTextAreaElement : HTMLInputElement;
  Object.getOwnPropertyDescriptor(proto.prototype, "value")?.set?.call(control, value);
  control.dispatchEvent(new Event("input", { bubbles: true }));
}

function Proposal({
  outcome,
  onApply,
  onDiscard,
}: {
  outcome: ImproveTextOutcome;
  onApply: (text: string) => void;
  onDiscard: () => void;
}) {
  if (!outcome.ok) {
    return (
      <p role="alert" className="text-xs text-signal">
        {ERROR_TEXT[outcome.error]}
      </p>
    );
  }
  return (
    <div className="space-y-2">
      <p className="text-xs tracking-wider text-muted uppercase">Versión propuesta</p>
      <p className="text-sm whitespace-pre-line">{outcome.text}</p>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => onApply(outcome.text)}
          className="border border-line px-3 py-1.5 text-xs text-accent transition-colors hover:border-accent"
        >
          Aplicar al campo
        </button>
        <button
          type="button"
          onClick={onDiscard}
          className="border border-line px-3 py-1.5 text-xs text-muted transition-colors hover:border-accent hover:text-accent"
        >
          Descartar
        </button>
      </div>
    </div>
  );
}

/**
 * «Mejorar con IA» para un campo de texto del formulario. Solo propone: aplicar
 * reemplaza el valor del campo, pero no guarda; el administrador sigue pulsando Guardar.
 */
export function AiImproveButton({ name, label }: { name: string; label: string }) {
  const anchor = useRef<HTMLButtonElement>(null);
  const [outcome, setOutcome] = useState<ImproveTextOutcome | null>(null);
  const [pending, start] = useTransition();

  function request() {
    const value = findControl(anchor.current, name)?.value ?? "";
    start(async () => setOutcome(await improveFieldAction({ label, value })));
  }

  function apply(text: string) {
    const control = findControl(anchor.current, name);
    if (control) writeControl(control, text);
    setOutcome(null);
  }

  return (
    <div className="mt-2">
      <button
        ref={anchor}
        type="button"
        disabled={pending}
        onClick={request}
        className="inline-flex items-center gap-1.5 text-xs text-muted transition-colors hover:text-accent disabled:opacity-60"
      >
        <Icon path={icons.sparkles} className="size-3.5" />
        {pending ? "Pensando…" : "Mejorar con IA"}
      </button>
      <div aria-live="polite" className="mt-2">
        {outcome ? (
          <Proposal outcome={outcome} onApply={apply} onDiscard={() => setOutcome(null)} />
        ) : null}
      </div>
    </div>
  );
}
