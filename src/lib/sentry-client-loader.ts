/**
 * Carga diferida del SDK de Sentry en el navegador.
 *
 * Importar `@sentry/nextjs` de forma estática en `instrumentation-client.ts`
 * metía ~50 KB gzip en el JS crítico de todas las páginas y su evaluación
 * competía con la hidratación (Lighthouse móvil de la portada: TBT y LCP).
 * Aquí el SDK se descarga cuando el navegador queda ocioso tras `load`, y los
 * errores ocurridos antes se guardan en un búfer acotado y se reenvían al
 * inicializar, para no perder los fallos tempranos.
 *
 * Las fronteras de error (`error.tsx`, `global-error.tsx`) reportan con
 * `captureClientException`, que pasa por el mismo búfer: así ningún componente
 * importa el SDK de forma estática (eso lo devolvería al JS de cada página).
 *
 * Módulo sin dependencias de `@sentry/nextjs`: el importador se inyecta para
 * poder probarlo en Node.
 */

export type RouterNavigationType = "push" | "replace" | "traverse";

/** Contexto opcional de un reporte (p. ej. qué frontera de error lo capturó). */
export type CaptureHint = { tags?: Record<string, string> };

/** Subconjunto del SDK que usa el cargador. */
export interface SentryClientApi {
  init(options: unknown): unknown;
  captureException(error: unknown, hint?: CaptureHint): unknown;
  captureRouterTransitionStart(href: string, navigationType: RouterNavigationType): void;
}

/** Superficie mínima de `window` que necesita el cargador. */
export interface LoaderWindow {
  addEventListener(type: string, listener: (event: unknown) => void, options?: unknown): void;
  removeEventListener(type: string, listener: (event: unknown) => void): void;
  requestIdleCallback?: (callback: () => void, options?: { timeout: number }) => unknown;
  setTimeout(callback: () => void, ms: number): unknown;
  document: { readyState: string };
}

export interface SentryClientLoaderOptions {
  win: LoaderWindow;
  importSentry: () => Promise<SentryClientApi>;
  initOptions: unknown;
  /** Errores tempranos que se conservan como máximo (los demás se descartan). */
  maxBufferedErrors?: number;
  /** Tope de espera de `requestIdleCallback` antes de forzar la carga. */
  idleTimeoutMs?: number;
}

export interface SentryClientLoader {
  onRouterTransitionStart(href: string, navigationType: RouterNavigationType): void;
  /** Reporta ya si el SDK está listo; si no, queda en el búfer hasta inicializar. */
  captureException(error: unknown, hint?: CaptureHint): void;
}

const DEFAULT_MAX_BUFFERED_ERRORS = 10;
const DEFAULT_IDLE_TIMEOUT_MS = 4000;

/** Extrae el error de un ErrorEvent o PromiseRejectionEvent. */
export function errorFromEvent(event: unknown): unknown {
  if (typeof event !== "object" || event === null) return event;
  const record = event as { error?: unknown; reason?: unknown; message?: unknown };
  if ("reason" in record) return record.reason;
  return record.error ?? record.message;
}

export function createSentryClientLoader(options: SentryClientLoaderOptions): SentryClientLoader {
  const { win, importSentry, initOptions } = options;
  const maxBuffered = options.maxBufferedErrors ?? DEFAULT_MAX_BUFFERED_ERRORS;
  const idleTimeout = options.idleTimeoutMs ?? DEFAULT_IDLE_TIMEOUT_MS;
  const buffered: Array<{ error: unknown; hint?: CaptureHint }> = [];
  let sdk: SentryClientApi | null = null;
  let failed = false;

  const enqueue = (error: unknown, hint?: CaptureHint) => {
    if (!failed && buffered.length < maxBuffered) buffered.push({ error, hint });
  };
  const bufferError = (event: unknown) => enqueue(errorFromEvent(event));
  win.addEventListener("error", bufferError);
  win.addEventListener("unhandledrejection", bufferError);

  const load = () => {
    importSentry()
      .then((mod) => {
        mod.init(initOptions);
        // Desde aquí los manejadores globales del SDK toman el relevo.
        win.removeEventListener("error", bufferError);
        win.removeEventListener("unhandledrejection", bufferError);
        for (const entry of buffered.splice(0)) mod.captureException(entry.error, entry.hint);
        sdk = mod;
      })
      .catch(() => {
        // Sin red o bloqueado por el usuario: el sitio sigue sin monitoreo.
        win.removeEventListener("error", bufferError);
        win.removeEventListener("unhandledrejection", bufferError);
        buffered.length = 0;
        failed = true;
      });
  };

  const scheduleWhenIdle = () => {
    if (win.requestIdleCallback) win.requestIdleCallback(load, { timeout: idleTimeout });
    else win.setTimeout(load, 1);
  };

  if (win.document.readyState === "complete") scheduleWhenIdle();
  else win.addEventListener("load", scheduleWhenIdle, { once: true });

  return {
    onRouterTransitionStart(href, navigationType) {
      sdk?.captureRouterTransitionStart(href, navigationType);
    },
    captureException(error, hint) {
      if (sdk) sdk.captureException(error, hint);
      else enqueue(error, hint);
    },
  };
}

/** Cargador activo de la página (lo registra instrumentation-client si hay DSN). */
let activeLoader: SentryClientLoader | null = null;

export function setActiveSentryLoader(loader: SentryClientLoader | null): void {
  activeLoader = loader;
}

/** Reporte desde componentes cliente; sin DSN (sin cargador) no hace nada. */
export function captureClientException(error: unknown, hint?: CaptureHint): void {
  activeLoader?.captureException(error, hint);
}
