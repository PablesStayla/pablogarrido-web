export type ParsedInternalNavigation = {
  isExternal: boolean;
  targetPathname: string;
  hashId: string | null;
  isSamePage: boolean;
};

export type PendingHashNavigation = {
  pathname: string;
  hashId: string;
};

export const SCROLL_OFFSET_CSS_VAR = "--scroll-offset";

const EXTERNAL_SCHEME = /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i;
const DEFAULT_HEADER_HEIGHT = 73;
const DEFAULT_SCROLL_GAP = 20;

let pendingHashNavigation: PendingHashNavigation | null = null;

export function normalizePathname(pathname: string): string {
  if (!pathname || pathname === "/") return "/";
  const trimmed = pathname.replace(/\/+$/, "");
  return trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
}

function decodeHashId(rawHash: string): string | null {
  const clean = rawHash.replace(/^#/, "").trim();
  if (!clean) return null;
  try {
    return decodeURIComponent(clean);
  } catch {
    return clean;
  }
}

function splitPathAndHash(href: string, currentPathname: string): { path: string; hash: string } {
  const hashIndex = href.indexOf("#");
  if (hashIndex === -1) return { path: href.split("?")[0] ?? "", hash: "" };
  const rawPath = (href.slice(0, hashIndex).split("?")[0] ?? "").trim();
  return { path: rawPath || currentPathname, hash: href.slice(hashIndex + 1) };
}

/**
 * Clasifica un enlace interno (`/#sobre-mi`, `/#proyectos`, `/#contacto`, `#demo`, `/`)
 * respecto de la ruta actual para decidir si debe desplazarse en la misma página.
 */
export function parseInternalNavigation(
  href: string,
  currentPathname: string,
): ParsedInternalNavigation {
  const normalizedCurrent = normalizePathname(currentPathname);
  const trimmed = href.trim();
  if (!trimmed || EXTERNAL_SCHEME.test(trimmed)) {
    return { isExternal: true, targetPathname: "", hashId: null, isSamePage: false };
  }
  const { path, hash } = splitPathAndHash(trimmed, normalizedCurrent);
  const targetPathname = normalizePathname(path);
  return {
    isExternal: false,
    targetPathname,
    hashId: decodeHashId(hash),
    isSamePage: targetPathname === normalizedCurrent,
  };
}

/** Calcula el desplazamiento libre (encabezado fijo + respiro visual) en píxeles. */
export function computeScrollOffset(headerHeight: number, extraGap = DEFAULT_SCROLL_GAP): number {
  const safeHeader = headerHeight > 0 ? Math.ceil(headerHeight) : DEFAULT_HEADER_HEIGHT;
  return Math.max(0, safeHeader + Math.max(0, Math.round(extraGap)));
}

/** Calcula la posición Y objetivo descontando el encabezado fijo y un respiro visual. */
export function computeScrollTop(
  elementTopInViewport: number,
  currentScrollY: number,
  headerHeight: number,
  extraGap = DEFAULT_SCROLL_GAP,
): number {
  const offset = computeScrollOffset(headerHeight, extraGap);
  return Math.max(0, Math.round(currentScrollY + elementTopInViewport - offset));
}

export function preferredScrollBehavior(prefersReducedMotion: boolean): ScrollBehavior {
  return prefersReducedMotion ? "auto" : "smooth";
}

function currentScrollBehavior(): ScrollBehavior {
  if (typeof window === "undefined") return "auto";
  return preferredScrollBehavior(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
}

/** Registra un destino `#hash` pendiente para la próxima transición de ruta. */
export function queuePendingHashNavigation(targetPathname: string, hashId: string | null): void {
  if (!hashId) {
    pendingHashNavigation = null;
    return;
  }
  pendingHashNavigation = {
    pathname: normalizePathname(targetPathname),
    hashId,
  };
}

/** Consume y retorna el destino `#hash` pendiente si coincide con la ruta actual. */
export function consumePendingHashNavigation(currentPathname: string): string | null {
  const pending = pendingHashNavigation;
  pendingHashNavigation = null;
  if (!pending) return null;
  return pending.pathname === normalizePathname(currentPathname) ? pending.hashId : null;
}

/** Localiza el encabezado fijo principal del sitio público. */
export function findStickyHeader(): HTMLElement | null {
  if (typeof document === "undefined") return null;
  return document.querySelector<HTMLElement>("body > header, header.sticky");
}

/** Alto del encabezado a partir de lo medido; sin medida válida usa el alto por defecto. */
export function headerHeightFrom(barHeight: number, borderBottom: number): number {
  if (!(barHeight > 0)) return DEFAULT_HEADER_HEIGHT;
  return Math.ceil(barHeight + (Number.isFinite(borderBottom) ? borderBottom : 0));
}

// Barra superior (primer hijo) y no el cajón móvil desplegado; si no hay, el encabezado entero.
function topBarHeight(header: HTMLElement): number {
  const topBar = header.firstElementChild as HTMLElement | null;
  return topBar?.getBoundingClientRect().height || header.getBoundingClientRect().height;
}

/** Mide la barra superior fija (con borde inferior) sin incluir el cajón móvil desplegado. */
export function measureStickyHeaderHeight(): number {
  const header = findStickyHeader();
  if (!header) return DEFAULT_HEADER_HEIGHT;
  const borderBottom = Number.parseFloat(window.getComputedStyle(header).borderBottomWidth);
  return headerHeightFrom(topBarHeight(header), borderBottom);
}

/** Sincroniza `--scroll-offset` en `<html>` para que CSS y JS compartan el mismo margen. */
export function syncDocumentScrollOffset(): number {
  const offset = computeScrollOffset(measureStickyHeaderHeight());
  if (typeof document !== "undefined") {
    document.documentElement.style.setProperty(SCROLL_OFFSET_CSS_VAR, `${offset}px`);
  }
  return offset;
}

function syncUrlHash(hashId: string): void {
  const targetHash = `#${hashId}`;
  if (window.location.hash === targetHash) return;
  window.history.pushState(
    null,
    "",
    `${window.location.pathname}${window.location.search}${targetHash}`,
  );
}

/** Desplaza suavemente hasta el elemento `id` respetando el alto real del encabezado fijo. */
function isBrowser(): boolean {
  return typeof window !== "undefined" && typeof document !== "undefined";
}

export function scrollToElementId(hashId: string, options: { updateHash?: boolean } = {}): boolean {
  if (!isBrowser()) return false;
  const target = document.getElementById(hashId);
  if (!target) return false;
  const headerHeight = measureStickyHeaderHeight();
  syncDocumentScrollOffset();
  const top = computeScrollTop(target.getBoundingClientRect().top, window.scrollY, headerHeight);
  if (options.updateHash) syncUrlHash(hashId);
  window.scrollTo({ top, behavior: currentScrollBehavior() });
  return true;
}

/** Vuelve suavemente al inicio de la página actual y limpia el hash si corresponde. */
export function scrollToTop(clearHash = true): void {
  if (typeof window === "undefined") return;
  if (clearHash && window.location.hash) {
    window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}`);
  }
  window.scrollTo({ top: 0, behavior: currentScrollBehavior() });
}

/**
 * Reintenta el desplazamiento durante unos frames tras una navegación entre
 * rutas para esperar a que el bloque destino termine de montarse.
 */
export function scheduleScrollToId(hashId: string, maxAttempts = 20): () => void {
  let frame = 0;
  let attempts = 0;
  let cancelled = false;

  const attempt = () => {
    if (cancelled) return;
    attempts += 1;
    if (scrollToElementId(hashId, { updateHash: false }) || attempts >= maxAttempts) return;
    frame = window.requestAnimationFrame(attempt);
  };

  frame = window.requestAnimationFrame(attempt);
  return () => {
    cancelled = true;
    window.cancelAnimationFrame(frame);
  };
}
