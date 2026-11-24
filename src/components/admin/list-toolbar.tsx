import Link from "next/link";
import { inputClass } from "@/components/admin/ui";
import { Icon, icons } from "@/components/icons";

type ListFilter = { label: string; href: string; active: boolean };

function ToolbarFilters({ filters }: { filters: ListFilter[] }) {
  if (filters.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-2 text-xs">
      {filters.map((filter) => (
        <Link
          key={filter.href}
          href={filter.href}
          aria-current={filter.active ? "true" : undefined}
          className={`inline-flex min-h-9 items-center border px-3 ${
            filter.active
              ? "border-accent text-accent"
              : "border-line text-muted hover:border-accent"
          }`}
        >
          {filter.label}
        </Link>
      ))}
    </div>
  );
}

function HiddenInputs({ hidden }: { hidden?: Record<string, string | undefined> }) {
  if (!hidden) return null;
  return (
    <>
      {Object.entries(hidden).map(([name, value]) =>
        value ? <input key={name} type="hidden" name={name} value={value} /> : null,
      )}
    </>
  );
}

function ClearFilterLink({ query, clearHref }: { query: string; clearHref?: string }) {
  if (!query || !clearHref) return null;
  return (
    <Link
      href={clearHref}
      className="inline-flex min-h-11 items-center px-1 text-xs text-muted underline underline-offset-4 hover:text-accent"
    >
      Limpiar
    </Link>
  );
}

/** Barra de búsqueda de listas: formulario GET + filtros como enlaces. */
export function ListToolbar({
  query,
  placeholder = "Buscar…",
  hidden,
  filters,
  clearHref,
}: {
  query: string;
  placeholder?: string;
  hidden?: Record<string, string | undefined>;
  filters?: ListFilter[];
  clearHref?: string;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-center gap-3">
      <form method="get" className="flex min-w-0 flex-1 items-center gap-2 sm:max-w-md">
        <HiddenInputs hidden={hidden} />
        <label className="relative min-w-0 flex-1">
          <span className="sr-only">{placeholder}</span>
          <Icon
            path={icons.search}
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted"
          />
          <input
            type="search"
            name="q"
            defaultValue={query}
            placeholder={placeholder}
            className={`${inputClass} pl-9`}
          />
        </label>
        <button
          type="submit"
          className="inline-flex min-h-11 items-center border border-line px-3 text-xs text-muted transition-colors hover:border-accent hover:text-accent"
        >
          Buscar
        </button>
        <ClearFilterLink query={query} clearHref={clearHref} />
      </form>

      <ToolbarFilters filters={filters ?? []} />
    </div>
  );
}
