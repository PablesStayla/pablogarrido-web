"use client";

import { usePathname } from "next/navigation";
import { type MutableRefObject, useEffect, useRef } from "react";
import {
  type AnalyticsEvent,
  attribution,
  type EventName,
  isLocalHostname,
  isTrackablePublicPath,
  safeLabel,
} from "@/lib/analytics/shared";

type Context = { sessionId: string; source: string; campaign: string };
type Page = { id: string; path: string };
type DeferredFetch = (
  url: string,
  init: RequestInit & { activateAfter: number },
) => { readonly activated: boolean };

const LAB_TOOLS = new Set(["flotacion", "balance", "pourbaix", "planta"]);
// Claves del esquema anterior (persistente): nunca se leen y se purgan al cargar.
const LEGACY_KEYS = ["pegm-analytics-consent", "pegm-analytics-visitor"] as const;

function blockedByNavigator(disabled: boolean): boolean {
  const privacy = navigator as Navigator & { globalPrivacyControl?: boolean };
  return disabled || navigator.doNotTrack === "1" || privacy.globalPrivacyControl === true;
}

/** Contexto de medición (sesión efímera + atribución). Null si el storage falla. */
function loadAnalyticsContext(): Context | null {
  try {
    const now = Date.now();
    const raw = sessionStorage.getItem("pegm-analytics-session");
    const session = raw ? (JSON.parse(raw) as (Context & { last?: number }) | null) : null;
    const context: Context =
      session?.last && now - session.last < 1800000
        ? { sessionId: session.sessionId, source: session.source, campaign: session.campaign }
        : { sessionId: crypto.randomUUID(), ...attribution(document.referrer, location.href) };
    sessionStorage.setItem("pegm-analytics-session", JSON.stringify({ ...context, last: now }));
    return context;
  } catch {
    return null;
  }
}

/** Segundos en primer plano: API nativa si está disponible; fallback por visibilidad. */
function computeForegroundSeconds(
  entries: PerformanceEntry[],
  start: number,
  seconds: number,
  visibleSince: number | null,
): number {
  if (entries.length) {
    let duration = 0;
    entries.forEach((entry, i) => {
      if (entry.name === "visible") {
        duration += Math.max(
          0,
          (entries[i + 1]?.startTime ?? performance.now()) - Math.max(start, entry.startTime),
        );
      }
    });
    return Math.min(3600, Math.floor(duration / 1000));
  }
  return Math.min(
    3600,
    Math.floor(seconds + (visibleSince === null ? 0 : (performance.now() - visibleSince) / 1000)),
  );
}

type ClickAction = { name: EventName; label: string };

/** Mapea un enlace pulsado al evento de analítica correspondiente (o null). */
function resolveClickRecord(url: URL, origin: string): ClickAction | null {
  if (url.pathname === "/cv-pablo-garrido.pdf" && url.origin === origin)
    return { name: "cv_download", label: "cv" };
  if (url.protocol === "mailto:") return { name: "email_click", label: "email" };
  if (url.hostname === "github.com") return { name: "outbound_click", label: "github" };
  if (url.hostname.endsWith("linkedin.com")) return { name: "outbound_click", label: "linkedin" };
  return null;
}

const LAB_PATHS = new Set(["/laboratorio", "/proyectos/simulacion-metalurgica-flotacion-pourbaix"]);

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

/** Carga web-vitals y emite métricas de rendimiento; devuelve el cleanup. */
function loadWebVitals(
  page: Page,
  emit: MutableRefObject<
    ((name: EventName, label?: string, value?: number, id?: string, page?: Page) => void) | null
  >,
): () => void {
  let active = true;
  const ids = new Map<string, string>();
  void import("web-vitals")
    .then(({ onLCP, onINP, onCLS, onTTFB, onFCP }) => {
      if (!active) return;
      const report = (metric: { name: string; value: number }) => {
        if (!active) return;
        if (!ids.has(metric.name)) ids.set(metric.name, crypto.randomUUID());
        emit.current?.(
          "performance",
          metric.name,
          Math.min(60000, Math.max(0, metric.value)),
          ids.get(metric.name),
          page,
        );
      };
      onLCP(report, { reportAllChanges: true });
      onINP(report, { reportAllChanges: true });
      onCLS(report, { reportAllChanges: true });
      onTTFB(report);
      onFCP(report);
    })
    .catch(() => {});
  return () => {
    active = false;
  };
}

/**
 * Medición anónima y cookieless: sin banner ni consentimiento — no identificamos
 * personas. El servidor deriva un hash diario rotatorio (IP + User-Agent) que
 * nunca se almacena: por construcción no hay seguimiento entre días.
 */
export function AnalyticsTracker({
  allowLocal = false,
  disabled = false,
}: {
  allowLocal?: boolean;
  disabled?: boolean;
}) {
  const path = usePathname();
  const blocked = blockedByNavigator(disabled);
  const current = useRef<Page | null>(null);
  const emit = useRef<
    ((name: EventName, label?: string, value?: number, id?: string, page?: Page) => void) | null
  >(null);

  // Purge de las claves del esquema anterior (consentimiento/visitante persistente).
  useEffect(() => {
    try {
      for (const key of LEGACY_KEYS) localStorage.removeItem(key);
    } catch {
      /* Sin almacenamiento: no hay claves que purgar. */
    }
  }, []);

  useEffect(() => {
    if (
      blocked ||
      !isTrackablePublicPath(path) ||
      (!allowLocal && isLocalHostname(location.hostname))
    )
      return;
    const context = loadAnalyticsContext();
    if (!context) return;

    const page = { id: crypto.randomUUID(), path };
    current.current = page;
    let active = true;
    let queue = new Map<string, AnalyticsEvent>();
    let deferred: AbortController | null = null;
    let pending: { readonly activated: boolean } | null = null;
    let fallbackTimer: ReturnType<typeof setTimeout> | undefined;
    let seconds = 0;
    let visibleSince = document.visibilityState === "visible" ? performance.now() : null;
    const start = performance.now();
    let depth = 0;
    const seen = new Set<string>();
    const fetchLater = (globalThis as typeof globalThis & { fetchLater?: DeferredFetch })
      .fetchLater;

    const body = () =>
      JSON.stringify({
        sessionId: context.sessionId,
        source: context.source,
        campaign: context.campaign,
        events: [...queue.values()],
      });
    const flush = () => {
      if (pending?.activated) queue.clear();
      deferred?.abort();
      pending = null;
      clearTimeout(fallbackTimer);
      if (!queue.size) return;
      const payload = body();
      queue = new Map();
      void fetch("/api/analytics", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: payload,
        keepalive: true,
      }).catch(() => {});
    };
    const schedule = () => {
      deferred?.abort();
      clearTimeout(fallbackTimer);
      if (fetchLater) {
        try {
          deferred = new AbortController();
          pending = fetchLater("/api/analytics", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: body(),
            activateAfter: 2000,
            signal: deferred.signal,
          });
          return;
        } catch {
          /* Recurso no disponible o cuota agotada: fetch con keepalive. */
        }
      }
      fallbackTimer = setTimeout(flush, 2000);
    };
    const record = (
      name: EventName,
      label = "",
      value = 0,
      id = crypto.randomUUID(),
      target = page,
    ) => {
      if (!active) return;
      if (pending?.activated) {
        queue.clear();
        pending = null;
      }
      if (queue.size >= 18) flush();
      queue.set(id, { id, pageId: target.id, path: target.path, name, label, value });
      schedule();
    };
    emit.current = record;
    // API nativa cuando existe; fallback por cambios de visibilidad, sin tiempo en segundo plano.
    const foregroundSeconds = () =>
      computeForegroundSeconds(
        performance.getEntriesByType("visibility-state"),
        start,
        seconds,
        visibleSince,
      );
    const summary = () => {
      record("pageview", "", 0, page.id);
      const event = queue.get(page.id);
      if (event) {
        event.activeSeconds = foregroundSeconds();
        event.scrollDepth = depth;
      }
      // Reprogramar incluye los valores del resumen, no una copia anterior del cuerpo.
      schedule();
    };
    const visibility = () => {
      if (document.visibilityState === "hidden") {
        if (visibleSince !== null) seconds += (performance.now() - visibleSince) / 1000;
        visibleSince = null;
        summary();
        flush();
      } else {
        visibleSince = performance.now();
      }
    };
    const scroll = () => {
      const height = document.documentElement.scrollHeight;
      depth = Math.max(depth, Math.min(100, Math.round(((scrollY + innerHeight) / height) * 100)));
    };
    const click = (event: MouseEvent) => {
      const anchor = event.target instanceof Element ? event.target.closest("a") : null;
      if (!anchor) return;
      const action = resolveClickRecord(new URL(anchor.href, location.href), location.origin);
      if (action) record(action.name, action.label);
    };
    const change = (event: Event) => {
      const tool = labToolOf(path, event.target);
      if (tool && !seen.has(`tool:${tool}`)) {
        seen.add(`tool:${tool}`);
        record("lab_interaction", tool);
      }
    };
    const contact = () => {
      record("contact_success");
      flush();
    };
    const error = () => record("client_error", "javascript");
    const rejection = () => record("client_error", "unhandled_promise");
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const label = sectionViewLabel(entry);
          if (!label || seen.has(label)) continue;
          seen.add(label);
          record("section_view", label);
        }
      },
      { threshold: 0.25 },
    );
    document
      .querySelectorAll("main section[id], main article[id], [data-analytics-project]")
      .forEach((el) => {
        observer.observe(el);
      });
    scroll();
    summary();
    flush();
    const heartbeat = setInterval(() => {
      if (document.visibilityState === "visible") {
        summary();
        flush();
        try {
          sessionStorage.setItem(
            "pegm-analytics-session",
            JSON.stringify({ ...context, last: Date.now() }),
          );
        } catch {
          /* Sin almacenamiento. */
        }
      }
    }, 60000);
    document.addEventListener("visibilitychange", visibility);
    document.addEventListener("click", click);
    document.addEventListener("change", change);
    window.addEventListener("scroll", scroll, { passive: true });
    window.addEventListener("pegm-contact-success", contact);
    window.addEventListener("error", error);
    window.addEventListener("unhandledrejection", rejection);
    return () => {
      summary();
      flush();
      active = false;
      emit.current = null;
      observer.disconnect();
      clearInterval(heartbeat);
      document.removeEventListener("visibilitychange", visibility);
      document.removeEventListener("click", click);
      document.removeEventListener("change", change);
      window.removeEventListener("scroll", scroll);
      window.removeEventListener("pegm-contact-success", contact);
      window.removeEventListener("error", error);
      window.removeEventListener("unhandledrejection", rejection);
    };
  }, [blocked, path, allowLocal]);

  useEffect(() => {
    if (blocked) return;
    const initialPage = current.current;
    if (!initialPage) return;
    return loadWebVitals(initialPage, emit);
  }, [blocked]);

  return null;
}
