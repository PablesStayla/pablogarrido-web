// Lista explícita: limita por privacidad qué páginas pueden registrar eventos.
export const PUBLIC_PATHS = [
  "/",
  "/en",
  "/cv",
  "/proyectos",
  "/cursos",
  "/carrito",
  "/privacidad",
  "/laboratorio",
  "/casos/analitica-industrial",
  "/casos/cartografia-minera",
  "/indicadores-mineros",
];

const PUBLIC_DETAIL_PATH = /^\/(?:proyectos|cursos)\/[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
 * Valida que una ruta sea pública y segura para analítica:
 * - rutas fijas de `PUBLIC_PATHS`, o
 * - fichas públicas `/proyectos/<slug>` y `/cursos/<slug>` (sin `/cursos/gracias`).
 */
export function isTrackablePublicPath(path: string): boolean {
  if (path.length > 120) return false;
  if (PUBLIC_PATHS.includes(path)) return true;
  return path !== "/cursos/gracias" && PUBLIC_DETAIL_PATH.test(path);
}
export const EVENT_NAMES = [
  "pageview",
  "cv_download",
  "email_click",
  "outbound_click",
  "section_view",
  "lab_interaction",
  "contact_success",
  "performance",
  "client_error",
] as const;
export type EventName = (typeof EVENT_NAMES)[number];
export type AnalyticsEvent = {
  id: string;
  pageId: string;
  name: EventName;
  path: string;
  label?: string;
  value?: number;
  activeSeconds?: number;
  scrollDepth?: number;
};
export const LABELS = [
  "",
  "github",
  "linkedin",
  "email",
  "cv",
  "sobre-mi",
  "especialidades",
  "proyectos",
  "trayectoria",
  "laboratorio",
  "contacto",
  "procesos",
  "simulacion",
  "datos",
  "aprendizaje",
  "about",
  "projects",
  "flotacion",
  "balance",
  "pourbaix",
  "planta",
  "ingenieria-y-datos",
  "analitica",
  "indicadores-mineros",
  "cartografia-minera",
  "LCP",
  "INP",
  "CLS",
  "TTFB",
  "FCP",
  "javascript",
  "unhandled_promise",
];
export function safeLabel(value: string) {
  return LABELS.includes(value) || /^project-\d{1,8}$/.test(value);
}
export function isLocalHostname(hostname: string) {
  return /^(localhost|127\.|0\.0\.0\.0$|\[?::1\]?$|192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(
    hostname,
  );
}
export function cleanCampaign(value: string | null) {
  // Los parámetros de campaña no deben contener correos ni texto libre.
  return value && /^[a-zA-Z0-9_.-]{1,64}$/.test(value) ? value : "";
}
export function attribution(referrer: string, url: string) {
  const current = new URL(url);
  const campaign = cleanCampaign(current.searchParams.get("utm_campaign"));
  const utmSource = cleanCampaign(current.searchParams.get("utm_source"));
  if (utmSource) return { source: utmSource, campaign };
  try {
    const previous = new URL(referrer);
    if (previous.host !== current.host && /^https?:$/.test(previous.protocol)) {
      return { source: previous.hostname.replace(/^www\./, "").slice(0, 100), campaign };
    }
  } catch {
    /* Sin referencia externa. */
  }
  return { source: "Directo", campaign };
}
export function percentile(values: number[], fraction = 0.75): number | null {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.max(0, Math.ceil(sorted.length * fraction) - 1)];
}

export const CHANNELS = [
  "Directo",
  "Buscadores",
  "LinkedIn",
  "Redes sociales",
  "Referido",
] as const;
export type Channel = (typeof CHANNELS)[number];

const SEARCH_ENGINES =
  /(^|\.)(google|bing|duckduckgo|yahoo|ecosia|brave|startpage|qwant|search\.)[a-z.-]*$/i;
const SOCIAL =
  /(^|\.)(github|x|twitter|t|facebook|instagram|threads|mastodon|tiktok|bsky|reddit|youtube)[a-z.-]*$/i;

/** Agrupa la procedencia cruda en canales de llegada (reclutadores, buscadores, referidos…). */
/** Reglas en orden de prioridad: la primera que coincide define el canal. */
const CHANNEL_RULES: ReadonlyArray<readonly [(host: string) => boolean, Channel]> = [
  [(host) => !host || host === "directo", "Directo"],
  [(host) => /(^|\.)linkedin\.com$/i.test(host) || host === "linkedin", "LinkedIn"],
  [(host) => SEARCH_ENGINES.test(host), "Buscadores"],
  [(host) => SOCIAL.test(host), "Redes sociales"],
];

export function channelOf(source: string): Channel {
  const host = source.trim().toLowerCase();
  return CHANNEL_RULES.find(([coincide]) => coincide(host))?.[1] ?? "Referido";
}
