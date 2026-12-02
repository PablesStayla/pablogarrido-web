"use client";

import { useRouter } from "next/navigation";
import { useCallback, useDeferredValue, useEffect, useMemo, useState } from "react";
import { useAdminWorkspace } from "@/components/admin/admin-workspace";
import {
  type AdminPaletteEntry,
  buildPaletteEntries,
} from "@/components/admin/command-palette-entries";
import { CommandDialog, groupIndexedItems } from "@/components/ui/command-dialog";

/** Atajo global Ctrl/⌘ + K: abre y cierra la paleta. */
function usePaletteHotkey(togglePalette: () => void) {
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        togglePalette();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [togglePalette]);
}

/** Entradas filtradas por la búsqueda, con la opción «Buscar en todo el contenido» al frente. */
function usePaletteResults(query: string) {
  const router = useRouter();
  const { state, actions } = useAdminWorkspace();
  const deferredQuery = useDeferredValue(query);

  const runAndClose = useCallback(
    (action: () => void) => {
      actions.setPaletteOpen(false);
      action();
    },
    [actions],
  );

  const items = useMemo<AdminPaletteEntry[]>(
    () =>
      buildPaletteEntries({
        unread: state.unread,
        pendingSuggestions: state.pendingSuggestions,
        push: (href) => () => runAndClose(() => router.push(href)),
        assign: (url) => () => runAndClose(() => window.location.assign(url)),
        openShortcuts: () => runAndClose(() => actions.setShortcutsOpen(true)),
      }),
    [state.unread, state.pendingSuggestions, actions, router, runAndClose],
  );

  return useMemo(() => {
    const term = deferredQuery.trim();
    if (!term) return items;
    const searchAll: AdminPaletteEntry = {
      id: `search-${term}`,
      group: "Buscar",
      label: `Buscar “${term}” en todo el contenido`,
      onSelect: () => runAndClose(() => router.push(`/admin/buscar?q=${encodeURIComponent(term)}`)),
    };
    return [
      searchAll,
      ...items.filter((item) => item.label.toLowerCase().includes(term.toLowerCase())),
    ];
  }, [items, deferredQuery, router, runAndClose]);
}

function PaletteGroups({ results }: { results: AdminPaletteEntry[] }) {
  const groups = useMemo(() => groupIndexedItems(results), [results]);
  return groups.map((group) => (
    <CommandDialog.Group key={group.heading} heading={group.heading}>
      {group.entries.map(({ item, index }) => (
        <CommandDialog.Item key={item.id} index={index} badge={item.badge} onSelect={item.onSelect}>
          {item.label}
        </CommandDialog.Item>
      ))}
    </CommandDialog.Group>
  ));
}

export function AdminCommandPalette() {
  const { state, actions } = useAdminWorkspace();
  const [query, setQuery] = useState("");
  const results = usePaletteResults(query);

  usePaletteHotkey(actions.togglePalette);

  useEffect(() => {
    if (state.paletteOpen) setQuery("");
  }, [state.paletteOpen]);

  const handleSelectIndex = useCallback(
    (index: number) => {
      results[index]?.onSelect();
    },
    [results],
  );

  return (
    <CommandDialog.Root
      open={state.paletteOpen}
      onOpenChange={actions.setPaletteOpen}
      label="Buscador del panel"
      itemCount={results.length}
      onSelectIndex={handleSelectIndex}
      resetKey={query}
    >
      <CommandDialog.Input
        value={query}
        onValueChange={setQuery}
        placeholder="Ir a una sección, crear o buscar…"
      />
      <CommandDialog.List
        isEmpty={results.length === 0}
        empty={`Sin resultados para “${query}”.`}
        maxHeightClass="max-h-[26rem]"
      >
        <PaletteGroups results={results} />
      </CommandDialog.List>
    </CommandDialog.Root>
  );
}
