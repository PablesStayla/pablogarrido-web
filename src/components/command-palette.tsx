"use client";

import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  openCommandPalette,
  PALETTE_OPEN_EVENT,
  type PaletteItem,
} from "@/components/command-palette-trigger";
import { CommandDialog, groupIndexedItems } from "@/components/ui/command-dialog";
import {
  parseInternalNavigation,
  queuePendingHashNavigation,
  scrollToElementId,
  scrollToTop,
} from "@/lib/smooth-scroll";

export { openCommandPalette, type PaletteItem };

function usePaletteTriggers(setOpen: React.Dispatch<React.SetStateAction<boolean>>) {
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen((value) => !value);
      }
    }
    function onOpen() {
      setOpen(true);
    }
    window.addEventListener("keydown", onKey);
    window.addEventListener(PALETTE_OPEN_EVENT, onOpen);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener(PALETTE_OPEN_EVENT, onOpen);
    };
  }, [setOpen]);
}

function navigateToTarget(href: string, pathname: string, push: (target: string) => void) {
  const nav = parseInternalNavigation(href, pathname);
  if (!nav.isExternal && nav.isSamePage) {
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        if (nav.hashId) scrollToElementId(nav.hashId, { updateHash: true });
        else scrollToTop(true);
      });
    });
    return;
  }
  if (!nav.isExternal) {
    queuePendingHashNavigation(nav.targetPathname, nav.hashId);
  }
  push(href);
}

export function CommandPalette({
  items,
  initialOpen = false,
}: {
  items: PaletteItem[];
  initialOpen?: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(initialOpen);
  const [query, setQuery] = useState("");

  usePaletteTriggers(setOpen);

  useEffect(() => {
    if (open) setQuery("");
  }, [open]);

  // Filtro síncrono (la lista es corta): con useDeferredValue, escribir y pulsar
  // Enter enseguida elegía el primer resultado SIN filtrar (p. ej. «Inicio»).
  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter((item) => item.label.toLowerCase().includes(q));
  }, [items, query]);

  const groups = useMemo(() => groupIndexedItems(results), [results]);

  const go = useCallback(
    (href: string) => {
      setOpen(false);
      navigateToTarget(href, pathname, router.push);
    },
    [pathname, router.push],
  );

  const handleSelectIndex = useCallback(
    (index: number) => {
      const target = results[index];
      if (target) go(target.href);
    },
    [results, go],
  );

  return (
    <CommandDialog.Root
      open={open}
      onOpenChange={setOpen}
      label="Buscador del sitio"
      itemCount={results.length}
      onSelectIndex={handleSelectIndex}
      resetKey={query}
      dialogProps={{ "data-palette": "" }}
    >
      <CommandDialog.Input
        value={query}
        onValueChange={setQuery}
        placeholder="Buscar en el sitio…"
      />
      <CommandDialog.List isEmpty={results.length === 0} empty={`Sin resultados para “${query}”.`}>
        {groups.map((group) => (
          <CommandDialog.Group key={group.heading} heading={group.heading}>
            {group.entries.map(({ item, index }) => (
              <CommandDialog.Item
                key={`${item.href}-${item.label}`}
                index={index}
                onSelect={() => go(item.href)}
              >
                {item.label}
              </CommandDialog.Item>
            ))}
          </CommandDialog.Group>
        ))}
      </CommandDialog.List>
    </CommandDialog.Root>
  );
}
