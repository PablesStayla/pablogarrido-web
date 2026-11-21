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

function isPlainLeftClick(event: MouseEvent): boolean {
  if (event.defaultPrevented || event.button !== 0) return false;
  return !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
}

function findInternalAnchor(target: EventTarget | null): HTMLAnchorElement | null {
  if (!(target instanceof Element)) return null;
  const anchor = target.closest<HTMLAnchorElement>("a[href]");
  if (!anchor || anchor.hasAttribute("download")) return null;
  if (anchor.target && anchor.target !== "_self") return null;
  return anchor;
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

function handleDocumentAnchorClick(event: MouseEvent, pathname: string): void {
  if (!isPlainLeftClick(event)) return;
  const anchor = findInternalAnchor(event.target);
  if (!anchor) return;
  const nav = parseInternalNavigation(anchor.getAttribute("href") ?? "", pathname);
  if (nav.isExternal) return;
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

function observeHeaderScrollOffset(): () => void {
  syncDocumentScrollOffset();
  const header = findStickyHeader();
  const target = (header?.firstElementChild as HTMLElement | null) ?? header;
  const observer =
    typeof ResizeObserver !== "undefined" && target
      ? new ResizeObserver(() => {
          syncDocumentScrollOffset();
        })
      : null;

  if (observer && target) observer.observe(target);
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
