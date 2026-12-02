"use client";

import type { ReactNode } from "react";
import { AssistantAvatar } from "@/components/chat/assistant-avatar";
import { useAssistant } from "@/components/chat/assistant-context";

/** Marco del panel del asistente: contenedor, cabecera y botones de ventana. */

export function AssistantPanel({ children }: { children: ReactNode }) {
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

export function AssistantHeader({ children }: { children?: ReactNode }) {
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

export function AssistantExpandButton() {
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

export function AssistantClearButton() {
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

export function AssistantCloseButton() {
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

export function AssistantViewport({ children }: { children: ReactNode }) {
  return <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden">{children}</div>;
}

export function AssistantScrollArea({ children }: { children: ReactNode }) {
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
