"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { ADMIN_NAV } from "@/components/admin/nav";
import { Icon, icons } from "@/components/icons";

type PaletteItem = {
  group: string;
  label: string;
  href: string;
  external?: boolean;
  download?: boolean;
  badge?: number;
  action?: "shortcuts";
};

const PUBLIC_URL = process.env.NEXT_PUBLIC_PUBLIC_SITE_URL ?? "https://pablogarrido.vercel.app";

function PaletteRow({
  item,
  index,
  active,
  onHover,
  onSelect,
}: {
  item: PaletteItem;
  index: number;
  active: boolean;
  onHover: () => void;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      data-index={index}
      onMouseEnter={onHover}
      onClick={onSelect}
      className={`flex min-h-11 w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm ${
        active ? "bg-surface text-ink" : "text-muted"
      }`}
    >
      <span className="flex min-w-0 items-center gap-2">
        <span className="truncate">{item.label}</span>
        {item.badge ? (
          <span className="rounded-full bg-accent/10 px-1.5 py-0.5 text-[10px] font-semibold text-accent">
            {item.badge}
          </span>
        ) : null}
      </span>
      {active ? <Icon path={icons.arrowRight} className="size-3.5 text-accent" /> : null}
    </button>
  );
}

export function AdminCommandPalette({
  open,
  onOpenChange,
  onShowShortcuts,
  unread,
  pendingSuggestions,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onShowShortcuts: () => void;
  unread: number;
  pendingSuggestions: number;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  const items = useMemo<PaletteItem[]>(() => {
    const navigation = ADMIN_NAV.flatMap((group) =>
      group.items.map((item) => ({
        group: group.label,
        label: item.label,
        href: item.href,
        badge:
          item.badge === "messages"
            ? unread
            : item.badge === "suggestions"
              ? pendingSuggestions
              : 0,
      })),
    );
    return [
      ...navigation,
      { group: "Crear", label: "Nuevo proyecto", href: "/admin/proyectos?new=1" },
      { group: "Crear", label: "Nuevo curso", href: "/admin/cursos?new=1" },
      { group: "Crear", label: "Nueva plantilla", href: "/admin/plantillas?new=1" },
      {
        group: "Acciones",
        label: "Exportar contenido (JSON)",
        href: "/admin/exportar",
        download: true,
      },
      {
        group: "Acciones",
        label: "Historial de cambios",
        href: "/admin/historial",
      },
      {
        group: "Acciones",
        label: "Ver atajos de teclado",
        href: "#atajos",
        action: "shortcuts",
      },
      { group: "Acciones", label: "Ver sitio público", href: PUBLIC_URL, external: true },
    ];
  }, [unread, pendingSuggestions]);

  const results = useMemo(() => {
    const term = query.trim();
    if (!term) return items;
    const searchAll: PaletteItem = {
      group: "Buscar",
      label: `Buscar “${term}” en todo el contenido`,
      href: `/admin/buscar?q=${encodeURIComponent(term)}`,
    };
    return [
      searchAll,
      ...items.filter((item) => item.label.toLowerCase().includes(term.toLowerCase())),
    ];
  }, [items, query]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        onOpenChange(!open);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onOpenChange, open]);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setActive(0);
    requestAnimationFrame(() => inputRef.current?.focus());
  }, [open]);

  useEffect(() => {
    listRef.current
      ?.querySelector(`[data-index="${active}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }, [active]);

  function go(item: PaletteItem) {
    onOpenChange(false);
    if (item.action === "shortcuts") {
      onShowShortcuts();
      return;
    }
    if (item.download) {
      window.location.assign(item.href);
      return;
    }
    if (item.external) {
      window.open(item.href, "_blank", "noreferrer");
      return;
    }
    router.push(item.href);
  }

  let lastGroup = "";

  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: el cierre por teclado lo da el dialog nativo (ESC).
    <dialog
      ref={dialogRef}
      aria-label="Buscador del panel"
      onClose={() => onOpenChange(false)}
      onCancel={() => onOpenChange(false)}
      onClick={(event) => {
        if (event.target === dialogRef.current) onOpenChange(false);
      }}
      className="m-0 h-full max-h-none w-full max-w-none bg-transparent p-0 backdrop:bg-ink/40 backdrop:backdrop-blur-sm"
    >
      {open ? (
        <div className="flex items-start justify-center px-4 pt-[12vh]">
          <div className="w-full max-w-lg border border-line bg-bg shadow-xl">
            <div className="flex items-center gap-3 border-b border-line px-4">
              <Icon path={icons.search} className="size-4 shrink-0 text-muted" />
              <input
                ref={inputRef}
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setActive(0);
                }}
                onKeyDown={(event) => {
                  if (event.key === "ArrowDown") {
                    event.preventDefault();
                    setActive((index) => Math.min(index + 1, results.length - 1));
                  }
                  if (event.key === "ArrowUp") {
                    event.preventDefault();
                    setActive((index) => Math.max(index - 1, 0));
                  }
                  if (event.key === "Enter" && results[active]) {
                    event.preventDefault();
                    go(results[active]);
                  }
                }}
                placeholder="Ir a una sección, crear o buscar…"
                className="h-12 w-full bg-transparent text-sm outline-none placeholder:text-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent"
              />
              <kbd className="hidden border border-line px-1.5 py-0.5 text-[10px] text-muted sm:block">
                ESC
              </kbd>
            </div>

            <ul ref={listRef} className="max-h-[26rem] overflow-y-auto p-2">
              {results.length === 0 ? (
                <li className="px-3 py-6 text-center text-sm text-muted">
                  Sin resultados para “{query}”.
                </li>
              ) : (
                results.map((item, index) => {
                  const showGroup = item.group !== lastGroup;
                  lastGroup = item.group;
                  return (
                    <li key={`${item.href}-${item.label}`}>
                      {showGroup ? (
                        <p className="px-3 pt-3 pb-1 text-[10px] font-medium tracking-[0.18em] text-muted uppercase">
                          {item.group}
                        </p>
                      ) : null}
                      <PaletteRow
                        item={item}
                        index={index}
                        active={index === active}
                        onHover={() => setActive(index)}
                        onSelect={() => go(item)}
                      />
                    </li>
                  );
                })
              )}
            </ul>
          </div>
        </div>
      ) : null}
    </dialog>
  );
}
