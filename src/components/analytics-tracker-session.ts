/**
 * Sesión de medición de una página: conecta eventos del DOM (visibilidad, scroll, clics,
 * secciones visibles, errores) con la cola de envío. Devuelve la función de limpieza.
 * La lógica sin DOM vive en `src/lib/analytics/` (cola, reloj y scroll).
 */
import {
  buildAnalyticsEvent,
  type AnalyticsContext as Context,
  type AnalyticsPage as Page,
  resolveClickRecord,
} from "@/lib/analytics/client";
import { createEventQueue, type DeferredFetch, type EventQueue } from "@/lib/analytics/event-queue";
import { createForegroundClock, createScrollDepth } from "@/lib/analytics/foreground";
import { type EventName, safeLabel } from "@/lib/analytics/shared";

export type RecordOptions = { label?: string; value?: number; id?: string; page?: Page };
export type RecordFn = (name: EventName, options?: RecordOptions) => void;

const LAB_TOOLS = new Set(["flotacion", "balance", "pourbaix", "planta"]);
const LAB_PATHS = new Set(["/laboratorio", "/proyectos/simulacion-metalurgica-flotacion-pourbaix"]);
const SESSION_KEY = "pegm-analytics-session";
const SECTION_SELECTOR = "main section[id], main article[id], [data-analytics-project]";
const HEARTBEAT_MS = 60000;

function readLabToolId(element: Element): string {
  const container = element.closest("[data-lab-tool], section[id]");
  if (!container) return "";
  return container.getAttribute("data-lab-tool") ?? container.id;
}

/** Herramienta del laboratorio interactuada (o null). */
function labToolOf(path: string, target: EventTarget | null): string | null {
  if (!LAB_PATHS.has(path) || !(target instanceof Element)) return null;
  const tool = readLabToolId(target);
  return LAB_TOOLS.has(tool) ? tool : null;
}

/** Etiqueta `data-analytics-project`/id de una sección visible (o null). */
function sectionViewLabel(entry: IntersectionObserverEntry): string | null {
  if (!entry.isIntersecting) return null;
  const el = entry.target as HTMLElement;
  const label = el.dataset.analyticsProject ? `project-${el.dataset.analyticsProject}` : el.id;
  return safeLabel(label) ? label : null;
}

type Deps = {
  record: RecordFn;
  queue: EventQueue;
  summary: () => void;
  seen: Set<string>;
  path: string;
};

function observeSections({ record, seen }: Deps): IntersectionObserver {
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        const label = sectionViewLabel(entry);
        if (!label || seen.has(label)) continue;
        seen.add(label);
        record("section_view", { label });
      }
    },
    { threshold: 0.25 },
  );
  for (const el of document.querySelectorAll(SECTION_SELECTOR)) observer.observe(el);
  return observer;
}

function clickHandler(record: RecordFn) {
  return (event: MouseEvent) => {
    const anchor = event.target instanceof Element ? event.target.closest("a") : null;
    if (!anchor) return;
    const action = resolveClickRecord(new URL(anchor.href, location.href), location.origin);
    if (action) record(action.name, { label: action.label });
  };
}

function labChangeHandler({ record, seen, path }: Deps) {
  return (event: Event) => {
    const tool = labToolOf(path, event.target);
    if (!tool || seen.has(`tool:${tool}`)) return;
    seen.add(`tool:${tool}`);
    record("lab_interaction", { label: tool });
  };
}

function persistSession(context: Context): void {
  try {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify({ ...context, last: Date.now() }));
  } catch {
    /* Sin almacenamiento. */
  }
}

/** Latido: mientras la pestaña está visible reenvía el resumen y renueva la sesión. */
function startHeartbeat({ summary, queue }: Deps, context: Context): () => void {
  const id = setInterval(() => {
    if (document.visibilityState !== "visible") return;
    summary();
    queue.flush();
    persistSession(context);
  }, HEARTBEAT_MS);
  return () => clearInterval(id);
}

type Listener = [EventTarget, string, EventListener, AddEventListenerOptions?];

function listenersFor(deps: Deps, handlers: { visibility: () => void; scroll: () => void }) {
  const { record, queue } = deps;
  const contact = () => {
    record("contact_success");
    queue.flush();
  };
  const list: Listener[] = [
    [document, "visibilitychange", handlers.visibility],
    [document, "click", clickHandler(record) as EventListener],
    [document, "change", labChangeHandler(deps)],
    [window, "scroll", handlers.scroll, { passive: true }],
    [window, "pegm-contact-success", contact],
    [window, "error", () => record("client_error", { label: "javascript" })],
    [window, "unhandledrejection", () => record("client_error", { label: "unhandled_promise" })],
  ];
  for (const [target, type, handler, options] of list)
    target.addEventListener(type, handler, options);
  return () => {
    for (const [target, type, handler] of list) target.removeEventListener(type, handler);
  };
}

type TrackingParams = {
  context: Context;
  page: Page;
  path: string;
  emit: { current: RecordFn | null };
};

/** Inicia la medición de la página y devuelve la limpieza (resumen final incluido). */
export function startTracking({ context, page, path, emit }: TrackingParams): () => void {
  const fetchLater = (globalThis as typeof globalThis & { fetchLater?: DeferredFetch }).fetchLater;
  const queue = createEventQueue({ context, fetchLater });
  const clock = createForegroundClock({ visible: document.visibilityState === "visible" });
  const scrollDepth = createScrollDepth();
  let active = true;

  const record: RecordFn = (name, options = {}) => {
    if (!active) return;
    const { label, value, id } = options;
    queue.add(buildAnalyticsEvent(name, options.page ?? page, { label, value, id }));
  };
  const summary = () => {
    record("pageview", { label: "", value: 0, id: page.id });
    const event = queue.get(page.id);
    if (event) {
      event.activeSeconds = clock.read();
      event.scrollDepth = scrollDepth.value();
    }
    // Reprogramar incluye los valores del resumen, no una copia anterior del cuerpo.
    queue.schedule();
  };
  const scroll = () =>
    scrollDepth.update(scrollY, innerHeight, document.documentElement.scrollHeight);
  const visibility = () => {
    if (document.visibilityState !== "hidden") return clock.show();
    clock.hide();
    summary();
    queue.flush();
  };

  emit.current = record;
  const deps: Deps = { record, queue, summary, seen: new Set(), path };
  const observer = observeSections(deps);
  scroll();
  summary();
  queue.flush();
  const stopHeartbeat = startHeartbeat(deps, context);
  const removeListeners = listenersFor(deps, { visibility, scroll });

  return () => {
    summary();
    queue.flush();
    active = false;
    emit.current = null;
    observer.disconnect();
    stopHeartbeat();
    removeListeners();
  };
}
