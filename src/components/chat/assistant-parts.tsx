"use client";

import Link from "next/link";
import { type KeyboardEvent, type ReactNode, useEffect } from "react";
import { AssistantAvatar } from "@/components/chat/assistant-avatar";
import { AssistantProvider, useAssistant } from "@/components/chat/assistant-context";
import {
  type AssistantMsg,
  type AssistantRating,
  CHAR_COUNTER_THRESHOLD,
  formatSourceLabel,
  GREETING_ID,
  MAX_INPUT_CHARS,
  normalizeSource,
} from "@/components/chat/assistant-types";
import { isSafeInternalPath, Markdown } from "@/components/chat/markdown-lite";

const THUMB_PATHS: Record<AssistantRating, string> = {
  up: "M7 10v12 M15 5.88 14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2a3.13 3.13 0 0 1 3 3.88Z",
  down: "M17 14V2 M9 18.12 10 14H4.17a2 2 0 0 1-1.92-2.56l2.33-8A2 2 0 0 1 6.5 2H20a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-2.76a2 2 0 0 0-1.79 1.11L12 22a3.13 3.13 0 0 1-3-3.88Z",
};

function AssistantPanel({ children }: { children: ReactNode }) {
  const { state } = useAssistant();
  if (!state.open) return null;
  // Móvil: hoja a pantalla completa (más espacio de lectura y sin el botón
  // flotante encima). Desde sm: tarjeta flotante, ampliable.
  const sizeClass = state.expanded
    ? "sm:max-h-[min(76vh,calc(100dvh-10.5rem))] sm:w-[min(94vw,34rem)]"
    : "sm:max-h-[min(70vh,calc(100dvh-10.5rem))] sm:w-[min(92vw,23.5rem)]";
  return (
    <div
      role="dialog"
      aria-label={state.copy.title}
      data-assistant-panel
      className={`fixed inset-0 z-50 flex h-dvh w-full flex-col bg-bg sm:inset-auto sm:bottom-24 sm:right-6 sm:h-auto sm:border sm:border-line sm:shadow-2xl sm:transition-[width,max-height] sm:duration-200 ${sizeClass}`}
    >
      {children}
    </div>
  );
}

function AssistantHeader({ children }: { children?: ReactNode }) {
  const { state } = useAssistant();
  return (
    <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-2.5">
      <div className="flex min-w-0 items-center gap-2.5">
        <AssistantAvatar size={36} active />
        <div className="min-w-0">
          <p className="font-serif text-sm font-semibold text-ink">{state.copy.title}</p>
          <p className="flex items-center gap-1.5 text-[11px] leading-tight text-muted">
            <span
              aria-hidden="true"
              className="inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500"
            />
            {state.copy.online}
          </p>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-1.5">{children}</div>
    </div>
  );
}

function AssistantExpandButton() {
  const { state, actions } = useAssistant();
  return (
    <button
      type="button"
      onClick={actions.toggleExpanded}
      aria-label={state.expanded ? state.copy.collapse : state.copy.expand}
      aria-pressed={state.expanded}
      className="hidden border border-line px-2 py-2 text-ink transition-colors hover:border-accent hover:text-accent sm:inline-flex"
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
        {state.expanded ? (
          <>
            <path d="M4 14h6v6" />
            <path d="M20 10h-6V4" />
            <path d="m14 10 7-7" />
            <path d="m3 21 7-7" />
          </>
        ) : (
          <>
            <path d="M15 3h6v6" />
            <path d="M9 21H3v-6" />
            <path d="m21 3-7 7" />
            <path d="m3 21 7-7" />
          </>
        )}
      </svg>
    </button>
  );
}

function AssistantClearButton() {
  const { state, actions } = useAssistant();
  return (
    <button
      type="button"
      onClick={actions.clear}
      aria-label={state.copy.clear}
      className="border border-line px-2 py-2 text-ink transition-colors hover:border-accent hover:text-accent"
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
        <path d="M3 6h18" />
        <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
        <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
      </svg>
    </button>
  );
}

function AssistantCloseButton() {
  const { state, actions } = useAssistant();
  return (
    <button
      type="button"
      onClick={actions.closePanel}
      aria-label={state.copy.close}
      className="border border-line px-2.5 py-2 text-sm leading-none text-ink transition-colors hover:border-accent hover:text-accent"
    >
      <span aria-hidden="true">×</span>
    </button>
  );
}

function AssistantViewport({ children }: { children: ReactNode }) {
  return <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden">{children}</div>;
}

function AssistantScrollArea({ children }: { children: ReactNode }) {
  const { actions, meta } = useAssistant();
  return (
    <div
      ref={meta.listRef}
      aria-live="polite"
      onScroll={actions.handleListScroll}
      className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto overscroll-contain px-4 py-3"
    >
      {children}
    </div>
  );
}

function AssistantUserBubble({ message }: { message: AssistantMsg }) {
  return (
    <div className="flex flex-col items-end gap-1">
      <div className="max-w-[85%] whitespace-pre-wrap bg-ink px-3 py-2 text-sm leading-relaxed text-bg">
        {message.content}
      </div>
    </div>
  );
}

function SourceChip({ source, english }: { source: string; english: boolean }) {
  const label = formatSourceLabel(source, english);
  const chipClass =
    "inline-flex min-h-7 items-center gap-1 border border-line bg-bg px-2 py-0.5 text-xs text-ink transition-colors hover:border-accent hover:text-accent";
  if (source.toLowerCase().endsWith(".pdf")) {
    return (
      <a href={source} download className={chipClass}>
        {label}
      </a>
    );
  }
  return (
    <Link href={source} className={chipClass}>
      {label}
    </Link>
  );
}

function AssistantReplySources({ message }: { message: AssistantMsg }) {
  const { state } = useAssistant();
  const safeSources = [...new Set((message.sources ?? []).map(normalizeSource))].filter(
    isSafeInternalPath,
  );
  if (safeSources.length === 0) return null;
  return (
    <nav
      aria-label={state.copy.sources}
      className="mt-2 flex flex-wrap items-center gap-1.5 border-t border-line pt-2"
    >
      <span className="text-[11px] tracking-wide text-muted uppercase">{state.copy.sources}:</span>
      {safeSources.map((source) => (
        <SourceChip key={source} source={source} english={state.english} />
      ))}
    </nav>
  );
}

function AssistantRetryButton({ message }: { message: AssistantMsg }) {
  const { state, actions } = useAssistant();
  if (!message.retryText || message.id === undefined) return null;
  const bubbleId = message.id;
  const retryText = message.retryText;
  return (
    <button
      type="button"
      disabled={state.busy}
      onClick={() => void actions.retry(bubbleId, retryText)}
      className="mt-1.5 inline-flex items-center gap-1 border border-accent px-2.5 py-1 text-xs font-medium text-accent transition-colors hover:bg-accent hover:text-bg disabled:opacity-40"
    >
      {state.copy.retry}
    </button>
  );
}

function AssistantReplyActions({ message }: { message: AssistantMsg }) {
  const { state, actions } = useAssistant();
  const bubbleKey = message.id ?? GREETING_ID;
  const rating = state.ratings[bubbleKey];
  const copied = state.copiedId === bubbleKey;

  return (
    <div className="flex items-center gap-1 px-1">
      {message.mode
        ? (["up", "down"] as const).map((value) => (
            <button
              key={value}
              type="button"
              aria-label={value === "up" ? state.copy.useful : state.copy.notUseful}
              aria-pressed={rating === value}
              disabled={Boolean(rating)}
              onClick={() => actions.rate(bubbleKey, value, message)}
              className={`rounded p-1 text-muted transition-colors enabled:hover:text-accent disabled:cursor-default ${
                rating === value ? "text-accent" : ""
              }`}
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
                <path d={THUMB_PATHS[value]} />
              </svg>
            </button>
          ))
        : null}
      <button
        type="button"
        aria-label={copied ? state.copy.copied : state.copy.copy}
        onClick={() => actions.copyMessage(bubbleKey, message)}
        className="rounded p-1 text-muted transition-colors hover:text-accent"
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
          {copied ? (
            <path d="M20 6 9 17l-5-5" />
          ) : (
            <>
              <rect x="9" y="9" width="13" height="13" rx="2" />
              <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
            </>
          )}
        </svg>
      </button>
    </div>
  );
}

function AssistantReplyBubble({
  message,
  children,
}: {
  message: AssistantMsg;
  children?: ReactNode;
}) {
  return (
    <div className="flex items-end gap-2">
      <AssistantAvatar size={22} />
      <div className="flex min-w-0 max-w-[85%] flex-col items-start gap-1">
        <div className="w-full border border-line bg-surface px-3 py-2 text-sm leading-relaxed text-ink">
          <Markdown>{message.content}</Markdown>
          <AssistantReplySources message={message} />
          <AssistantRetryButton message={message} />
        </div>
        {children}
      </div>
    </div>
  );
}

function AssistantMessages() {
  const { state } = useAssistant();
  return (
    <>
      {state.bubbles.map((message) => {
        const key = message.id ?? GREETING_ID;
        if (message.role === "user") {
          return <AssistantUserBubble key={key} message={message} />;
        }
        return (
          <AssistantReplyBubble key={key} message={message}>
            <AssistantReplyActions message={message} />
          </AssistantReplyBubble>
        );
      })}
    </>
  );
}

function AssistantSuggestions() {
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
function AssistantQuickActions() {
  const { state, actions } = useAssistant();
  if (state.messages.length > 0) return null;
  const actionClass =
    "inline-flex min-h-9 items-center gap-1.5 border border-accent px-2.5 py-1.5 text-[13px] font-medium text-accent transition-colors hover:bg-accent hover:text-bg";
  return (
    <div className="mt-1 flex flex-col gap-1.5">
      <p className="text-[11px] tracking-wide text-muted uppercase">{state.copy.quickActions}</p>
      <div className="flex flex-wrap gap-2">
        <a href="/cv-pablo-garrido.pdf" download className={actionClass}>
          {state.copy.quickCv} <span aria-hidden="true">↓</span>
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
          {state.copy.quickContact} <span aria-hidden="true">→</span>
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

function AssistantFollowUps() {
  const { state, actions } = useAssistant();
  const items = latestFollowUps(state.messages, state.busy);
  if (items.length === 0) return null;
  return (
    <div className="mt-1 flex flex-col gap-1.5 pl-7">
      <p className="text-[11px] tracking-wide text-muted uppercase">{state.copy.followUps}</p>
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

function AssistantThinkingIndicator() {
  const { state } = useAssistant();
  if (!state.busy) return null;
  return <p className="text-xs text-muted">{state.copy.thinking}</p>;
}

function AssistantJumpToLatest() {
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

function AssistantComposer() {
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

function AssistantDisclaimer() {
  const { state } = useAssistant();
  return (
    <p className="border-t border-line px-4 py-2 text-[11px] leading-snug text-muted">
      {state.copy.disclaimer}
    </p>
  );
}

function AssistantTrigger() {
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

/** Compound components del asistente de portafolio. */
export const Assistant = {
  Provider: AssistantProvider,
  Panel: AssistantPanel,
  Header: AssistantHeader,
  ExpandButton: AssistantExpandButton,
  ClearButton: AssistantClearButton,
  CloseButton: AssistantCloseButton,
  Viewport: AssistantViewport,
  ScrollArea: AssistantScrollArea,
  Messages: AssistantMessages,
  UserBubble: AssistantUserBubble,
  ReplyBubble: AssistantReplyBubble,
  ReplySources: AssistantReplySources,
  RetryButton: AssistantRetryButton,
  ReplyActions: AssistantReplyActions,
  QuickActions: AssistantQuickActions,
  Suggestions: AssistantSuggestions,
  FollowUps: AssistantFollowUps,
  ThinkingIndicator: AssistantThinkingIndicator,
  JumpToLatest: AssistantJumpToLatest,
  Composer: AssistantComposer,
  Disclaimer: AssistantDisclaimer,
  Trigger: AssistantTrigger,
};
