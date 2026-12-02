"use client";

import { usePathname } from "next/navigation";
import { type MutableRefObject, useEffect, useRef } from "react";
import { type RecordFn, startTracking } from "@/components/analytics-tracker-session";
import {
  type AnalyticsContext as Context,
  type AnalyticsPage as Page,
  reusableSession,
  shouldTrack,
} from "@/lib/analytics/client";
import { attribution } from "@/lib/analytics/shared";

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
    const context =
      reusableSession(sessionStorage.getItem("pegm-analytics-session"), now) ?? newContext();
    sessionStorage.setItem("pegm-analytics-session", JSON.stringify({ ...context, last: now }));
    return context;
  } catch {
    return null;
  }
}

function newContext(): Context {
  return { sessionId: crypto.randomUUID(), ...attribution(document.referrer, location.href) };
}

/** Carga web-vitals y emite métricas de rendimiento; devuelve el cleanup. */
function loadWebVitals(page: Page, emit: MutableRefObject<RecordFn | null>): () => void {
  let active = true;
  const ids = new Map<string, string>();
  void import("web-vitals")
    .then(({ onLCP, onINP, onCLS, onTTFB, onFCP }) => {
      if (!active) return;
      const report = (metric: { name: string; value: number }) => {
        if (!active) return;
        if (!ids.has(metric.name)) ids.set(metric.name, crypto.randomUUID());
        emit.current?.("performance", {
          label: metric.name,
          value: Math.min(60000, Math.max(0, metric.value)),
          id: ids.get(metric.name),
          page,
        });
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
  const emit = useRef<RecordFn | null>(null);

  // Purge de las claves del esquema anterior (consentimiento/visitante persistente).
  useEffect(() => {
    try {
      for (const key of LEGACY_KEYS) localStorage.removeItem(key);
    } catch {
      /* Sin almacenamiento: no hay claves que purgar. */
    }
  }, []);

  useEffect(() => {
    if (!shouldTrack({ blocked, path, allowLocal, hostname: location.hostname })) return;
    const context = loadAnalyticsContext();
    if (!context) return;
    const page = { id: crypto.randomUUID(), path };
    current.current = page;
    return startTracking({ context, page, path, emit });
  }, [blocked, path, allowLocal]);

  useEffect(() => {
    if (blocked) return;
    const initialPage = current.current;
    if (!initialPage) return;
    return loadWebVitals(initialPage, emit);
  }, [blocked]);

  return null;
}
