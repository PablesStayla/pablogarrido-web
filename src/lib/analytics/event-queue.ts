/**
 * Cola de eventos de analítica del navegador: agrupa, difiere y envía por lotes.
 * Usa `fetchLater` cuando existe (el navegador envía aunque se cierre la pestaña) y,
 * si no, un temporizador con `fetch` + `keepalive`. Sin DOM: todo se inyecta para probarlo.
 */
import type { AnalyticsContext } from "@/lib/analytics/client";
import type { AnalyticsEvent } from "@/lib/analytics/shared";

export type DeferredFetch = (
  url: string,
  init: RequestInit & { activateAfter: number },
) => { readonly activated: boolean };

export type EventQueueOptions = {
  context: AnalyticsContext;
  fetchLater?: DeferredFetch;
  send?: (payload: string) => void;
  maxEvents?: number;
  delayMs?: number;
};

const ENDPOINT = "/api/analytics";
const JSON_HEADERS = { "Content-Type": "application/json" };

function defaultSend(payload: string): void {
  void fetch(ENDPOINT, {
    method: "POST",
    headers: JSON_HEADERS,
    body: payload,
    keepalive: true,
  }).catch(() => {});
}

function serializeBatch(context: AnalyticsContext, queue: Map<string, AnalyticsEvent>): string {
  return JSON.stringify({
    sessionId: context.sessionId,
    source: context.source,
    campaign: context.campaign,
    events: [...queue.values()],
  });
}

export function createEventQueue(options: EventQueueOptions) {
  const { context, fetchLater, send = defaultSend, maxEvents = 18, delayMs = 2000 } = options;
  let queue = new Map<string, AnalyticsEvent>();
  let deferred: AbortController | null = null;
  let pending: { readonly activated: boolean } | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;

  // Si el envío diferido ya salió, su contenido no debe repetirse.
  const dropActivated = () => {
    if (!pending?.activated) return;
    queue.clear();
    pending = null;
  };

  const flush = () => {
    if (pending?.activated) queue.clear();
    deferred?.abort();
    pending = null;
    clearTimeout(timer);
    if (!queue.size) return;
    const payload = serializeBatch(context, queue);
    queue = new Map();
    send(payload);
  };

  const scheduleDeferred = (): boolean => {
    if (!fetchLater) return false;
    try {
      deferred = new AbortController();
      pending = fetchLater(ENDPOINT, {
        method: "POST",
        headers: JSON_HEADERS,
        body: serializeBatch(context, queue),
        activateAfter: delayMs,
        signal: deferred.signal,
      });
      return true;
    } catch {
      return false; // Recurso no disponible o cuota agotada: se usa fetch con keepalive.
    }
  };

  const schedule = () => {
    deferred?.abort();
    clearTimeout(timer);
    if (!scheduleDeferred()) timer = setTimeout(flush, delayMs);
  };

  const add = (event: AnalyticsEvent) => {
    dropActivated();
    if (queue.size >= maxEvents) flush();
    queue.set(event.id, event);
    schedule();
  };

  return { add, flush, schedule, get: (id: string) => queue.get(id) };
}

export type EventQueue = ReturnType<typeof createEventQueue>;
