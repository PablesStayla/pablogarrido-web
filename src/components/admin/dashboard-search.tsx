"use client";

import Link from "next/link";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Icon, icons } from "@/components/icons";
import {
  type AdminSearchEntityKind,
  type AdminSearchGroupedResults,
  type AdminSearchItem,
  filterAdminSearchItems,
  normalizeAdminSearchQuery,
} from "@/lib/admin-search";

type ScopeFilter = "all" | AdminSearchEntityKind;

const SCOPE_LABELS: { id: ScopeFilter; label: string }[] = [
  { id: "all", label: "Todo" },
  { id: "project", label: "Proyectos" },
  { id: "message", label: "Mensajes" },
  { id: "course", label: "Cursos" },
];

function kindBadgeStyle(kind: AdminSearchEntityKind) {
  return kind === "message" ? "border-accent/40 text-accent" : "border-line text-muted";
}

function getScopeCount(grouped: AdminSearchGroupedResults, scope: ScopeFilter): number {
  switch (scope) {
    case "project":
      return grouped.projects.length;
    case "message":
      return grouped.messages.length;
    case "course":
      return grouped.courses.length;
    default:
      return grouped.total;
  }
}

function SearchResultSection({
  title,
  viewAllHref,
  items,
}: {
  title: string;
  viewAllHref: string;
  items: AdminSearchItem[];
}) {
  if (items.length === 0) return null;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2 px-1">
        <h3 className="text-xs font-medium tracking-wider text-muted uppercase">
          {title} ({items.length})
        </h3>
        <Link href={viewAllHref} className="text-xs text-muted transition-colors hover:text-accent">
          Ver sección →
        </Link>
      </div>
      <ul className="divide-y divide-line border border-line bg-bg">
        {items.map((item) => (
          <li key={`${item.kind}-${item.id}`}>
            <Link
              href={item.href}
              className="group flex items-start justify-between gap-4 px-4 py-3 transition-colors hover:bg-surface"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-medium text-ink transition-colors group-hover:text-accent">
                    {item.title}
                  </span>
                  {item.badge ? (
                    <span
                      className={`border px-1.5 py-0.5 text-[10px] tracking-wider uppercase ${kindBadgeStyle(item.kind)}`}
                    >
                      {item.badge}
                    </span>
                  ) : null}
                </div>
                {item.meta ? (
                  <p className="mt-0.5 truncate text-xs text-accent">{item.meta}</p>
                ) : null}
                {item.subtitle ? (
                  <p className="mt-1 line-clamp-1 text-xs text-muted">{item.subtitle}</p>
                ) : null}
              </div>
              <span className="shrink-0 pt-0.5 text-xs text-muted transition-colors group-hover:text-accent">
                Abrir →
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ScopeFilterTabs({
  grouped,
  scope,
  onSelect,
}: {
  grouped: AdminSearchGroupedResults;
  scope: ScopeFilter;
  onSelect: (next: ScopeFilter) => void;
}) {
  return (
    <fieldset className="flex flex-wrap gap-1.5 border-0 p-0">
      <legend className="sr-only">Filtrar resultados</legend>
      {SCOPE_LABELS.map((tab) => {
        const active = scope === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            aria-pressed={active}
            onClick={() => onSelect(tab.id)}
            className={`border px-2.5 py-1 text-xs transition-colors ${
              active
                ? "border-accent bg-accent/10 text-accent"
                : "border-line bg-bg text-muted hover:border-accent/60 hover:text-accent"
            }`}
          >
            {tab.label} ({getScopeCount(grouped, tab.id)})
          </button>
        );
      })}
    </fieldset>
  );
}

function SearchResultsPanel({
  cleanedQuery,
  grouped,
  scope,
  onSelectScope,
}: {
  cleanedQuery: string;
  grouped: AdminSearchGroupedResults;
  scope: ScopeFilter;
  onSelectScope: (next: ScopeFilter) => void;
}) {
  const showProjects = scope === "all" || scope === "project";
  const showMessages = scope === "all" || scope === "message";
  const showCourses = scope === "all" || scope === "course";
  const visibleCount = getScopeCount(grouped, scope);

  const countLabel =
    grouped.total === 0
      ? `No hay coincidencias para “${cleanedQuery}”.`
      : `${grouped.total} ${grouped.total === 1 ? "resultado" : "resultados"} para “${cleanedQuery}”`;

  return (
    <div className="mt-4 space-y-4 border-t border-line pt-4" aria-live="polite">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted">{countLabel}</p>
        <ScopeFilterTabs grouped={grouped} scope={scope} onSelect={onSelectScope} />
      </div>

      {visibleCount === 0 ? (
        <p className="border border-line bg-surface/40 p-4 text-sm text-muted">
          {grouped.total === 0
            ? "Prueba con otro título, correo, etiqueta o contenido de proyecto, mensaje o curso."
            : "No hay coincidencias en esta categoría. Selecciona «Todo» para ver los demás resultados."}
        </p>
      ) : (
        <div className="space-y-4">
          {showProjects ? (
            <SearchResultSection
              title="Proyectos"
              viewAllHref="/admin/proyectos"
              items={grouped.projects}
            />
          ) : null}
          {showMessages ? (
            <SearchResultSection
              title="Mensajes"
              viewAllHref="/admin/mensajes"
              items={grouped.messages}
            />
          ) : null}
          {showCourses ? (
            <SearchResultSection
              title="Cursos"
              viewAllHref="/admin/cursos"
              items={grouped.courses}
            />
          ) : null}
        </div>
      )}
    </div>
  );
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target.isContentEditable;
}

export function DashboardSearch({
  items,
  initialQuery = "",
}: {
  items: AdminSearchItem[];
  initialQuery?: string;
}) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState(initialQuery);
  const [scope, setScope] = useState<ScopeFilter>("all");

  useEffect(() => {
    setQuery(initialQuery);
  }, [initialQuery]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const isSlash = event.key === "/" && !event.metaKey && !event.ctrlKey && !event.altKey;
      if (isSlash && !isEditableTarget(event.target)) {
        event.preventDefault();
        inputRef.current?.focus();
      } else if (event.key === "Escape" && document.activeElement === inputRef.current) {
        setQuery("");
        setScope("all");
        inputRef.current?.blur();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const cleanedQuery = normalizeAdminSearchQuery(query);
  const grouped = useMemo(() => filterAdminSearchItems(items, query, 6), [items, query]);

  return (
    <section aria-label="Búsqueda rápida" className="mb-8 border border-line bg-bg p-4 sm:p-5">
      <search aria-label="Buscar proyectos, mensajes o cursos">
        <form action="/admin" method="GET" className="flex flex-wrap items-center gap-2">
          <label htmlFor={inputId} className="sr-only">
            Buscar proyectos, mensajes o cursos
          </label>
          <div className="relative min-w-56 flex-1">
            <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-muted">
              <Icon path={icons.search} className="size-4" />
            </span>
            <input
              ref={inputRef}
              id={inputId}
              name="q"
              type="search"
              value={query}
              onChange={(event) => {
                const next = event.target.value;
                setQuery(next);
                if (!next.trim()) setScope("all");
              }}
              placeholder="Buscar proyectos, mensajes o cursos…"
              autoComplete="off"
              className="search-input-bare h-10 w-full border border-line bg-surface/50 pr-24 pl-10 text-sm text-ink transition-colors placeholder:text-muted focus:border-accent focus:bg-bg focus:outline-none [&::-webkit-search-cancel-button]:hidden [&::-webkit-search-decoration]:hidden"
            />
            {cleanedQuery ? (
              <button
                type="button"
                aria-label="Limpiar búsqueda"
                onClick={() => {
                  setQuery("");
                  setScope("all");
                  inputRef.current?.focus();
                }}
                className="absolute inset-y-1.5 right-1.5 inline-flex items-center gap-1 border border-line bg-bg px-2 text-xs text-muted transition-colors hover:border-accent hover:text-accent"
              >
                <Icon path={icons.x} className="size-3.5" />
                <span className="hidden sm:inline">Limpiar</span>
              </button>
            ) : (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 right-3 hidden -translate-y-1/2 border border-line bg-bg px-1.5 py-0.5 font-mono text-[11px] text-muted sm:inline-block"
              >
                /
              </span>
            )}
          </div>
          <button
            type="submit"
            className="h-10 border border-ink bg-ink px-4 text-xs font-medium text-bg transition-opacity hover:opacity-85"
          >
            Buscar
          </button>
        </form>
      </search>

      {cleanedQuery ? (
        <SearchResultsPanel
          cleanedQuery={cleanedQuery}
          grouped={grouped}
          scope={scope}
          onSelectScope={setScope}
        />
      ) : null}
    </section>
  );
}
