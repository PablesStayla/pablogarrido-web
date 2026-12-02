"use client";

import Link from "next/link";
import { type KeyboardEvent, useEffect } from "react";
import { AssistantAvatar } from "@/components/chat/assistant-avatar";
import { useAssistant } from "@/components/chat/assistant-context";
import {
  type AssistantMsg,
  CHAR_COUNTER_THRESHOLD,
  MAX_INPUT_CHARS,
} from "@/components/chat/assistant-types";

/** Entrada del asistente: sugerencias, seguimientos, compositor, aviso y botón flotante. */

export function AssistantSuggestions() {
  const { state, actions } = useAssistant();
  if (state.messages.length > 0) return null;
  return (
    <div className="mt-1 flex flex-wrap gap-2">
      {state.suggestions.map((suggestion) => (
        <button
          key={suggestion}
          type="button"
          onClick={() => void actions.send(suggestion)}
          className="min-h-9 border border-line bg-bg px-2.5 py-1.5 text-left text-[13px] text-ink transition-colors hover:border-accent hover:text-accent"
        >
          {suggestion}
        </button>
      ))}
    </div>
  );
}

/**
 * Accesos directos para reclutadores: actúan en vez de gastar una respuesta.
 * Solo en el estado inicial, junto a las sugerencias.
 */
export function AssistantQuickActions() {
  const { state, actions } = useAssistant();
  if (state.messages.length > 0) return null;
  const actionClass =
    "inline-flex min-h-9 items-center gap-1.5 border border-accent px-2.5 py-1.5 text-[13px] font-medium text-accent transition-colors hover:bg-accent hover:text-bg";
  return (
    <div className="mt-1 flex flex-col gap-1.5">
      <p className="text-[11px] text-muted">{state.copy.quickActions}</p>
      <div className="flex flex-wrap gap-2">
        <a href="/cv-pablo-garrido.pdf" download className={actionClass}>
          {state.copy.quickCv}
        </a>
        <button
          type="button"
          onClick={() => void actions.send(state.copy.quickSummaryPrompt)}
          className={actionClass}
        >
          {state.copy.quickSummary}
        </button>
        <Link
          href={state.english ? "/en#contacto" : "/#contacto"}
          onClick={actions.closePanel}
          className={actionClass}
        >
          {state.copy.quickContact}
        </Link>
      </div>
    </div>
  );
}

function latestFollowUps(messages: AssistantMsg[], busy: boolean): string[] {
  if (busy) return [];
  const latest = messages.at(-1);
  if (latest?.role !== "assistant") return [];
  return latest.followUps ?? [];
}

export function AssistantFollowUps() {
  const { state, actions } = useAssistant();
  const items = latestFollowUps(state.messages, state.busy);
  if (items.length === 0) return null;
  return (
    <div className="mt-1 flex flex-col gap-1.5 pl-7">
      <p className="text-[11px] text-muted">{state.copy.followUps}</p>
      <div className="flex flex-wrap gap-1.5">
        {items.map((question) => (
          <button
            key={question}
            type="button"
            onClick={() => void actions.send(question)}
            className="min-h-9 border border-line bg-bg px-2.5 py-1 text-left text-[13px] text-ink transition-colors hover:border-accent hover:text-accent"
          >
            {question}
          </button>
        ))}
      </div>
    </div>
  );
}

export function AssistantThinkingIndicator() {
  const { state } = useAssistant();
  if (!state.busy) return null;
  return <p className="text-xs text-muted">{state.copy.thinking}</p>;
}

export function AssistantJumpToLatest() {
  const { state, actions } = useAssistant();
  if (!state.jumpAvailable) return null;
  return (
    <button
      type="button"
      onClick={actions.scrollToBottom}
      aria-label={state.copy.jump}
      className="absolute bottom-2 right-3 border border-line bg-bg/95 p-1.5 text-ink shadow transition-colors hover:border-accent hover:text-accent"
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-4 w-4"
      >
        <path d="M12 5v14" />
        <path d="m19 12-7 7-7-7" />
      </svg>
    </button>
  );
}

export function AssistantComposer() {
  const { state, actions, meta } = useAssistant();
  const showCounter = state.input.length >= CHAR_COUNTER_THRESHOLD;

  useEffect(() => {
    const el = meta.inputRef.current;
    if (!el) return;
    el.style.height = state.input ? "auto" : "";
    if (state.input) el.style.height = `${Math.min(el.scrollHeight, 112)}px`;
  }, [state.input, meta.inputRef]);

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void actions.send(state.input);
    }
  };

  return (
    <form
      className="flex flex-col gap-1.5 border-t border-line p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:pb-3"
      onSubmit={(event) => {
        event.preventDefault();
        void actions.send(state.input);
      }}
    >
      <div className="flex items-end gap-2">
        <label htmlFor="assistant-input" className="sr-only">
          {state.copy.inputLabel}
        </label>
        <textarea
          id="assistant-input"
          ref={meta.inputRef}
          rows={1}
          value={state.input}
          onChange={(event) => actions.setInput(event.target.value)}
          onKeyDown={handleKeyDown}
          maxLength={MAX_INPUT_CHARS}
          autoComplete="off"
          placeholder={state.copy.placeholder}
          className="max-h-28 min-h-[2.5rem] min-w-0 flex-1 resize-none border border-line bg-bg px-3 py-2 text-base leading-snug sm:min-h-[2.125rem] sm:text-sm text-ink placeholder:text-muted focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
        />
        {state.busy ? (
          <button
            type="button"
            onClick={actions.stop}
            className="min-h-10 shrink-0 border border-accent px-3 py-2 text-sm font-semibold text-accent transition-colors hover:bg-accent hover:text-bg"
          >
            {state.copy.stop}
          </button>
        ) : (
          <button
            type="submit"
            className="min-h-10 shrink-0 bg-ink px-3 py-2 text-sm font-semibold text-bg transition-opacity hover:opacity-90"
          >
            {state.copy.send}
          </button>
        )}
      </div>
      {showCounter ? (
        <p className="text-right text-[10px] tabular-nums text-muted">
          {state.input.length} / {MAX_INPUT_CHARS}
        </p>
      ) : null}
    </form>
  );
}

export function AssistantDisclaimer() {
  const { state } = useAssistant();
  return (
    <p className="border-t border-line px-4 py-2 text-[11px] leading-snug text-muted">
      {state.copy.disclaimer}
    </p>
  );
}

export function AssistantTrigger() {
  const { state, actions, meta } = useAssistant();
  return (
    <button
      ref={meta.fabRef}
      type="button"
      onClick={actions.openPanel}
      aria-label={state.copy.fab}
      aria-expanded={state.open}
      // En móvil la hoja ocupa toda la pantalla: el botón flotante se oculta
      // mientras está abierta para no tapar el campo de texto.
      className={`fixed bottom-5 right-4 z-40 flex items-center justify-center rounded-full shadow-lg transition-transform hover:scale-105 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent sm:bottom-6 sm:right-6 ${state.open ? "max-sm:hidden" : ""}`}
    >
      <AssistantAvatar size={56} active />
    </button>
  );
}
