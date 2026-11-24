"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import {
  PALETTE_OPEN_EVENT,
  PALETTE_PRELOAD_EVENT,
  type PaletteItem,
} from "@/components/command-palette-trigger";

const loadCommandPalette = () =>
  import("@/components/command-palette").then((mod) => mod.CommandPalette);

const LazyCommandPalette = dynamic(loadCommandPalette, { ssr: false });

function isPaletteShortcut(event: KeyboardEvent): boolean {
  return (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k";
}

/**
 * Monta la paleta de comandos bajo demanda (Ctrl/Cmd+K o evento desde SiteHeader)
 * y precarga su chunk ante hover/focus (`bundle-preload`).
 */
export function CommandPaletteLoader({ items }: { items: PaletteItem[] }) {
  const [activated, setActivated] = useState(false);

  useEffect(() => {
    if (activated) return;
    function onKey(event: KeyboardEvent) {
      if (!isPaletteShortcut(event)) return;
      event.preventDefault();
      setActivated(true);
    }
    function onOpen() {
      setActivated(true);
    }
    function onPreload() {
      void loadCommandPalette();
    }
    window.addEventListener("keydown", onKey);
    window.addEventListener(PALETTE_OPEN_EVENT, onOpen);
    window.addEventListener(PALETTE_PRELOAD_EVENT, onPreload);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener(PALETTE_OPEN_EVENT, onOpen);
      window.removeEventListener(PALETTE_PRELOAD_EVENT, onPreload);
    };
  }, [activated]);

  if (!activated) return null;
  return <LazyCommandPalette items={items} initialOpen />;
}
