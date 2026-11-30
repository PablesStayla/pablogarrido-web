/**
 * Piezas puras del rastreador de analítica del navegador
 * (`src/components/analytics-tracker.tsx`): decisiones sin DOM ni red, para
 * probarlas en aislamiento. El componente solo orquesta eventos y envíos.
 */
import {
  type AnalyticsEvent,
  type EventName,
  isLocalHostname,
  isTrackablePublicPath,
} from "@/lib/analytics/shared";

export type AnalyticsContext = { sessionId: string; source: string; campaign: string };
export type AnalyticsPage = { id: string; path: string };
export type ClickAction = { name: EventName; label: string };

/** Una sesión se reutiliza solo si tuvo actividad en los últimos 30 minutos. */
export const SESSION_TTL_MS = 30 * 60 * 1000;

/** Medir solo rutas públicas, sin bloqueo del navegador y fuera de localhost (salvo permiso). */
export function shouldTrack(options: {
  blocked: boolean;
  path: string;
  allowLocal: boolean;
  hostname: string;
}): boolean {
  if (options.blocked || !isTrackablePublicPath(options.path)) return false;
  return options.allowLocal || !isLocalHostname(options.hostname);
}

/** Contexto de la sesión guardada si sigue vigente; null si no hay, expiró o está corrupta. */
export function reusableSession(raw: string | null, now: number): AnalyticsContext | null {
  const session = parseSession(raw);
  if (!session?.last || now - session.last >= SESSION_TTL_MS) return null;
  return { sessionId: session.sessionId, source: session.source, campaign: session.campaign };
}

function parseSession(raw: string | null): (AnalyticsContext & { last?: number }) | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as (AnalyticsContext & { last?: number }) | null;
  } catch {
    return null;
  }
}

type ClickRule = { matches: (url: URL, origin: string) => boolean; action: ClickAction };

// Primera regla que coincide gana; el orden importa (el CV propio antes que los externos).
const CLICK_RULES: readonly ClickRule[] = [
  {
    matches: (url, origin) => url.pathname === "/cv-pablo-garrido.pdf" && url.origin === origin,
    action: { name: "cv_download", label: "cv" },
  },
  { matches: (url) => url.protocol === "mailto:", action: { name: "email_click", label: "email" } },
  {
    matches: (url) => url.hostname === "github.com",
    action: { name: "outbound_click", label: "github" },
  },
  {
    matches: (url) => url.hostname.endsWith("linkedin.com"),
    action: { name: "outbound_click", label: "linkedin" },
  },
];

/** Mapea un enlace pulsado al evento de analítica correspondiente (o null). */
export function resolveClickRecord(url: URL, origin: string): ClickAction | null {
  return CLICK_RULES.find((rule) => rule.matches(url, origin))?.action ?? null;
}

/** Evento listo para la cola: id nuevo si no viene, etiqueta vacía y valor 0 por defecto. */
export function buildAnalyticsEvent(
  name: EventName,
  page: AnalyticsPage,
  options: { label?: string; value?: number; id?: string } = {},
): AnalyticsEvent {
  const id = options.id ?? crypto.randomUUID();
  return {
    id,
    pageId: page.id,
    path: page.path,
    name,
    label: options.label ?? "",
    value: options.value ?? 0,
  };
}
