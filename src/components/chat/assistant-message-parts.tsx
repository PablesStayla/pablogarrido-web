"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { AssistantAvatar } from "@/components/chat/assistant-avatar";
import { useAssistant } from "@/components/chat/assistant-context";
import {
  type AssistantMsg,
  type AssistantRating,
  formatSourceLabel,
  GREETING_ID,
  normalizeSource,
} from "@/components/chat/assistant-types";
import { isSafeInternalPath, Markdown } from "@/components/chat/markdown-lite";

/** Burbujas de conversación del asistente: usuario, respuesta, fuentes y acciones. */

const THUMB_PATHS: Record<AssistantRating, string> = {
  up: "M7 10v12 M15 5.88 14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2a3.13 3.13 0 0 1 3 3.88Z",
  down: "M17 14V2 M9 18.12 10 14H4.17a2 2 0 0 1-1.92-2.56l2.33-8A2 2 0 0 1 6.5 2H20a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-2.76a2 2 0 0 0-1.79 1.11L12 22a3.13 3.13 0 0 1-3-3.88Z",
};

export function AssistantUserBubble({ message }: { message: AssistantMsg }) {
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

export function AssistantReplySources({ message }: { message: AssistantMsg }) {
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
      <span className="text-[11px] text-muted">{state.copy.sources}:</span>
      {safeSources.map((source) => (
        <SourceChip key={source} source={source} english={state.english} />
      ))}
    </nav>
  );
}

export function AssistantRetryButton({ message }: { message: AssistantMsg }) {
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

export function AssistantReplyActions({ message }: { message: AssistantMsg }) {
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

export function AssistantReplyBubble({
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

export function AssistantMessages() {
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
