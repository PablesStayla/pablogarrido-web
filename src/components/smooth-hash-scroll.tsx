"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import {
  consumePendingHashNavigation,
  findStickyHeader,
  type ParsedInternalNavigation,
  parseInternalNavigation,
  queuePendingHashNavigation,
  scheduleScrollToId,
  scrollToElementId,
  scrollToTop,
  syncDocumentScrollOffset,
} from "@/lib/smooth-scroll";

const MODIFIER_KEYS = ["metaKey", "ctrlKey", "shiftKey", "altKey"] as const;

function isPlainLeftClick(event: MouseEvent): boolean {
  if (event.defaultPrevented || event.button !== 0) return false;
  return !MODIFIER_KEYS.some((key) => event[key]);
}

// Solo enlaces que navegan en la misma pestaña y no descargan.
function navigatesInPlace(anchor: HTMLAnchorElement): boolean {
  if (anchor.hasAttribute("download")) return false;
  return !anchor.target || anchor.target === "_self";
}

function findInternalAnchor(target: EventTarget | null): HTMLAnchorElement | null {
  if (!(target instanceof Element)) return null;
  const anchor = target.closest<HTMLAnchorElement>("a[href]");
  return anchor && navigatesInPlace(anchor) ? anchor : null;
}

function currentUrlHashId(): string | null {
  const raw = window.location.hash.replace(/^#/, "").trim();
  if (!raw) return null;
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

function afterLayoutCommit(callback: () => void): void {
  window.requestAnimationFrame(() => {
    window.requestAnimationFrame(callback);
  });
}

function handleSamePageClick(event: MouseEvent, nav: ParsedInternalNavigation): void {
  if (nav.hashId) {
    if (!document.getElementById(nav.hashId)) return;
    event.preventDefault();
    const targetId = nav.hashId;
    afterLayoutCommit(() => {
      scrollToElementId(targetId, { updateHash: true });
    });
    return;
  }
  if (window.scrollY > 0 || window.location.hash) {
    event.preventDefault();
    afterLayoutCommit(() => {
      scrollToTop(true);
    });
  }
}

/** Navegación interna del clic, o null si es un clic que no debemos tocar. */
function internalNavigationOf(
  event: MouseEvent,
  pathname: string,
): ParsedInternalNavigation | null {
  const anchor = isPlainLeftClick(event) ? findInternalAnchor(event.target) : null;
  if (!anchor) return null;
  const nav = parseInternalNavigation(anchor.getAttribute("href") ?? "", pathname);
  return nav.isExternal ? null : nav;
}

function handleDocumentAnchorClick(event: MouseEvent, pathname: string): void {
  const nav = internalNavigationOf(event, pathname);
  if (!nav) return;
  if (!nav.isSamePage) {
    queuePendingHashNavigation(nav.targetPathname, nav.hashId);
    return;
  }
  handleSamePageClick(event, nav);
}

function handleLocationHashSync(): void {
  const hashId = currentUrlHashId();
  if (hashId) {
    scrollToElementId(hashId, { updateHash: false });
  }
}

/** Observa cambios de tamaño de la barra fija; devuelve null si no hay qué observar. */
function observeHeaderResize(): ResizeObserver | null {
  const header = findStickyHeader();
  const target = (header?.firstElementChild as HTMLElement | null) ?? header;
  if (!target || typeof ResizeObserver === "undefined") return null;
  const observer = new ResizeObserver(() => {
    syncDocumentScrollOffset();
  });
  observer.observe(target);
  return observer;
}

function observeHeaderScrollOffset(): () => void {
  syncDocumentScrollOffset();
  const observer = observeHeaderResize();
  window.addEventListener("resize", syncDocumentScrollOffset, { passive: true });
  window.addEventListener("orientationchange", syncDocumentScrollOffset, { passive: true });

  return () => {
    observer?.disconnect();
    window.removeEventListener("resize", syncDocumentScrollOffset);
    window.removeEventListener("orientationchange", syncDocumentScrollOffset);
  };
}

/**
 * Coordina el desplazamiento suave hacia anclas internas en la misma página
 * (`#sobre-mi`, `#proyectos`, `#contacto`, etc.), mantiene sincronizado
 * `scroll-padding-top` con el alto real del encabezado en cada dispositivo
 * y gestiona transiciones con `#hash` entre rutas e historial del navegador.
 */
export function SmoothHashScroll() {
  const pathname = usePathname();

  useEffect(() => observeHeaderScrollOffset(), []);

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      handleDocumentAnchorClick(event, pathname);
    };

    // Fase de captura: intercepta antes que Next.js <Link> sin impedir handlers como cerrar el menú móvil.
    document.addEventListener("click", onClick, true);
    window.addEventListener("hashchange", handleLocationHashSync);
    window.addEventListener("popstate", handleLocationHashSync);
    return () => {
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("hashchange", handleLocationHashSync);
      window.removeEventListener("popstate", handleLocationHashSync);
    };
  }, [pathname]);

  useEffect(() => {
    syncDocumentScrollOffset();
    const hashId = consumePendingHashNavigation(pathname) ?? currentUrlHashId();
    if (!hashId) return;
    return scheduleScrollToId(hashId);
  }, [pathname]);

  return null;
}
