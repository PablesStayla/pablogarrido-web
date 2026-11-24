"use client";

import { useRouter } from "next/navigation";
import { useCallback, useDeferredValue, useEffect, useMemo, useState } from "react";
import { useAdminWorkspace } from "@/components/admin/admin-workspace";
import { ADMIN_NAV } from "@/components/admin/nav";
import { CommandDialog, groupIndexedItems } from "@/components/ui/command-dialog";

type AdminPaletteEntry = {
  id: string;
  group: string;
  label: string;
  badge?: number;
  onSelect: () => void;
};

const PUBLIC_URL = process.env.NEXT_PUBLIC_PUBLIC_SITE_URL ?? "https://pablogarrido.vercel.app";

function navBadge(
  badge: (typeof ADMIN_NAV)[number]["items"][number]["badge"],
  unread: number,
  pendingSuggestions: number,
): number {
  if (badge === "messages") return unread;
  if (badge === "suggestions") return pendingSuggestions;
  return 0;
}

export function AdminCommandPalette() {
  const router = useRouter();
  const { state, actions } = useAdminWorkspace();
  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        actions.togglePalette();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [actions]);

  useEffect(() => {
    if (state.paletteOpen) setQuery("");
  }, [state.paletteOpen]);

  const runAndClose = useCallback(
    (action: () => void) => {
      actions.setPaletteOpen(false);
      action();
    },
    [actions],
  );

  const items = useMemo<AdminPaletteEntry[]>(() => {
    const push = (href: string) => () => runAndClose(() => router.push(href));
    const navigation = ADMIN_NAV.flatMap((group) =>
      group.items.map((item) => ({
        id: item.href,
        group: group.label,
        label: item.label,
        badge: navBadge(item.badge, state.unread, state.pendingSuggestions),
        onSelect: push(item.href),
      })),
    );
    return [
      ...navigation,
      {
        id: "new-project",
        group: "Crear",
        label: "Nuevo proyecto",
        onSelect: push("/admin/proyectos?new=1"),
      },
      {
        id: "new-course",
        group: "Crear",
        label: "Nuevo curso",
        onSelect: push("/admin/cursos?new=1"),
      },
      {
        id: "new-template",
        group: "Crear",
        label: "Nueva plantilla",
        onSelect: push("/admin/plantillas?new=1"),
      },
      {
        id: "export-json",
        group: "Acciones",
        label: "Exportar contenido (JSON)",
        onSelect: () => runAndClose(() => window.location.assign("/admin/exportar")),
      },
      {
        id: "export-sales-csv",
        group: "Acciones",
        label: "Exportar ventas (CSV)",
        onSelect: () =>
          runAndClose(() => window.location.assign("/admin/exportar/csv?entity=sales")),
      },
      {
        id: "export-messages-csv",
        group: "Acciones",
        label: "Exportar mensajes (CSV)",
        onSelect: () =>
          runAndClose(() => window.location.assign("/admin/exportar/csv?entity=messages")),
      },
      {
        id: "export-audit-csv",
        group: "Acciones",
        label: "Exportar auditoría (CSV)",
        onSelect: () =>
          runAndClose(() => window.location.assign("/admin/exportar/csv?entity=audit")),
      },
      {
        id: "history",
        group: "Acciones",
        label: "Historial de cambios",
        onSelect: push("/admin/historial"),
      },
      {
        id: "shortcuts",
        group: "Acciones",
        label: "Ver atajos de teclado",
        onSelect: () => runAndClose(() => actions.setShortcutsOpen(true)),
      },
      {
        id: "public-site",
        group: "Acciones",
        label: "Ver sitio público",
        onSelect: () => runAndClose(() => window.location.assign(PUBLIC_URL)),
      },
    ];
  }, [state.unread, state.pendingSuggestions, actions, router, runAndClose]);

  const results = useMemo(() => {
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

  const groups = useMemo(() => groupIndexedItems(results), [results]);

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
        {groups.map((group) => (
          <CommandDialog.Group key={group.heading} heading={group.heading}>
            {group.entries.map(({ item, index }) => (
              <CommandDialog.Item
                key={item.id}
                index={index}
                badge={item.badge}
                onSelect={item.onSelect}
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
