import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/admin/ui";
import { Icon, icons } from "@/components/icons";
import { PrintButton } from "@/components/print-button";
import { PrintDocumentShell } from "@/components/print-document-chrome";
import { requireAdminPage } from "@/lib/admin-session";
import { buildAuditHref, normalizeAuditDateRange, normalizeAuditQuery } from "@/lib/audit-search";
import { formatChileDateTime } from "@/lib/chile-time";
import { adminAuditLog, adminDistinctAuditActions } from "@/lib/data";
import { buildAuditPrintMeta, formatAuditFilterSummary } from "@/lib/print-meta";

export const metadata: Metadata = {
  title: "Auditoría",
  robots: { index: false },
};

type AuditRow = Awaited<ReturnType<typeof adminAuditLog>>["rows"][number];

function chipClass(active: boolean) {
  return `border px-3 py-1 text-xs transition-colors ${
    active
      ? "border-accent bg-accent/10 text-accent"
      : "border-line bg-bg text-muted hover:border-accent/60 hover:text-accent"
  }`;
}

function AuditFilterBar({
  action,
  q,
  from,
  to,
  actions,
  buildHref,
}: {
  action: string;
  q: string;
  from: string;
  to: string;
  actions: string[];
  buildHref: (next: {
    page?: number;
    action?: string;
    q?: string;
    from?: string;
    to?: string;
  }) => string;
}) {
  const hasSearchOrDate = Boolean(q || from || to);

  return (
    <div data-print-hide className="mb-5 space-y-3">
      <search aria-label="Buscar en registros de auditoría">
        <form action="/admin/auditoria" method="GET" className="flex flex-wrap items-center gap-2">
          {action ? <input type="hidden" name="action" value={action} /> : null}
          <label htmlFor="audit-search" className="sr-only">
            Buscar por usuario o entidad
          </label>
          <div className="relative min-w-56 flex-1 sm:max-w-xs">
            <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-muted">
              <Icon path={icons.search} className="size-4" />
            </span>
            <input
              key={`audit-q-${q}`}
              id="audit-search"
              name="q"
              type="search"
              defaultValue={q}
              placeholder="Buscar por usuario o entidad…"
              className="h-9 w-full border border-line bg-bg pr-3 pl-9 text-sm text-ink transition-colors placeholder:text-muted focus:border-accent"
            />
          </div>

          <label
            htmlFor="audit-from"
            className="flex h-9 items-center gap-1.5 border border-line bg-bg px-2.5 text-xs text-muted focus-within:border-accent"
          >
            <span>Desde</span>
            <input
              key={`audit-from-${from}`}
              id="audit-from"
              name="from"
              type="date"
              defaultValue={from}
              className="bg-transparent text-xs text-ink tabular-nums focus:outline-none"
            />
          </label>

          <label
            htmlFor="audit-to"
            className="flex h-9 items-center gap-1.5 border border-line bg-bg px-2.5 text-xs text-muted focus-within:border-accent"
          >
            <span>Hasta</span>
            <input
              key={`audit-to-${to}`}
              id="audit-to"
              name="to"
              type="date"
              defaultValue={to}
              className="bg-transparent text-xs text-ink tabular-nums focus:outline-none"
            />
          </label>

          <button
            type="submit"
            className="h-9 border border-ink bg-ink px-4 text-xs font-medium text-bg transition-opacity hover:opacity-85"
          >
            Buscar
          </button>

          {hasSearchOrDate ? (
            <Link
              href={buildHref({ q: "", from: "", to: "", page: 1 })}
              className="inline-flex h-9 items-center gap-1 border border-line bg-bg px-3 text-xs text-muted transition-colors hover:border-accent hover:text-accent"
            >
              <Icon path={icons.x} className="size-3.5" />
              Limpiar
            </Link>
          ) : null}
        </form>
      </search>

      <nav aria-label="Filtrar por acción" className="flex flex-wrap gap-2">
        <Link
          href={buildHref({ action: "", page: 1 })}
          aria-current={action === "" ? "page" : undefined}
          className={chipClass(action === "")}
        >
          Todas
        </Link>
        {actions.map((item) => (
          <Link
            key={item}
            href={buildHref({ action: item, page: 1 })}
            aria-current={item === action ? "page" : undefined}
            className={chipClass(item === action)}
          >
            {item}
          </Link>
        ))}
      </nav>
    </div>
  );
}

function AuditTable({ rows, hasActiveFilters }: { rows: AuditRow[]; hasActiveFilters: boolean }) {
  if (rows.length === 0) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 p-5 text-sm text-muted">
        <p>
          {hasActiveFilters
            ? "No se encontraron registros que coincidan con los filtros aplicados."
            : "Sin registros."}
        </p>
        {hasActiveFilters ? (
          <Link
            href="/admin/auditoria"
            data-print-hide
            className="border border-line px-3 py-1.5 text-xs text-ink transition-colors hover:border-accent hover:text-accent"
          >
            Restablecer filtros
          </Link>
        ) : null}
      </div>
    );
  }

  return (
    <table className="audit-print-table w-full min-w-160 text-left text-sm">
      <thead>
        <tr className="border-b border-line text-xs tracking-wider text-muted uppercase">
          <th className="px-4 py-3 font-medium">Fecha</th>
          <th className="px-4 py-3 font-medium">Usuario</th>
          <th className="px-4 py-3 font-medium">Acción</th>
          <th className="px-4 py-3 font-medium">Entidad</th>
          <th className="px-4 py-3 font-medium">Detalle</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-line">
        {rows.map((entry) => (
          <tr key={entry.id}>
            <td className="px-4 py-3 whitespace-nowrap text-muted">
              {formatChileDateTime(entry.createdAt)}
            </td>
            <td className="px-4 py-3">{entry.userEmail}</td>
            <td className="px-4 py-3">{entry.action}</td>
            <td className="px-4 py-3 text-accent">{entry.entity}</td>
            <td className="px-4 py-3 text-muted" title={entry.event}>
              {entry.detail || "—"}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export default async function AdminAuditPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; action?: string; q?: string; from?: string; to?: string }>;
}) {
  await requireAdminPage();
  const params = await searchParams;
  const action = typeof params.action === "string" ? params.action : "";
  const q = normalizeAuditQuery(params.q);
  const { from, to } = normalizeAuditDateRange(params.from, params.to);
  const requestedPage = Number(params.page ?? "1") || 1;

  const [{ rows, total, page, pageCount }, actions] = await Promise.all([
    adminAuditLog({ page: requestedPage, action, query: q, from, to }),
    adminDistinctAuditActions(),
  ]);

  const currentFilters = { action, q, from, to };
  const buildHref = (next: {
    page?: number;
    action?: string;
    q?: string;
    from?: string;
    to?: string;
  }) => buildAuditHref(currentFilters, next);
  const entryLabel = total === 1 ? "entrada" : "entradas";
  const filterSummary = formatAuditFilterSummary({
    action,
    q,
    from,
    to,
    total,
    shown: rows.length,
  });
  const printMeta = buildAuditPrintMeta({
    action,
    q,
    from,
    to,
    total,
    shown: rows.length,
  });

  return (
    <PrintDocumentShell meta={printMeta}>
      <PageHeader
        title="Auditoría"
        description={`Registro de todas las acciones realizadas en el panel (${total} ${entryLabel}).`}
      />

      <AuditFilterBar
        action={action}
        q={q}
        from={from}
        to={to}
        actions={actions}
        buildHref={buildHref}
      />

      <div className="audit-table-wrap overflow-x-auto border border-line bg-bg">
        <div className="audit-table-toolbar flex flex-wrap items-center justify-between gap-3 border-b border-line bg-surface/60 px-4 py-2.5">
          <p className="text-xs text-muted">
            <span className="font-medium text-ink">Resultados filtrados:</span> {filterSummary}
            {pageCount > 1 ? ` · Vista página ${page} de ${pageCount}` : ""}
          </p>
          <PrintButton
            label="Exportar PDF"
            ariaLabel="Exportar registros filtrados a PDF"
            disabled={rows.length === 0}
            className="inline-flex h-8 shrink-0 items-center gap-2 border border-line bg-bg px-3 text-xs font-medium text-ink transition-colors hover:border-accent hover:text-accent disabled:cursor-not-allowed disabled:opacity-45"
          />
        </div>
        <AuditTable rows={rows} hasActiveFilters={Boolean(q || action || from || to)} />
      </div>

      {pageCount > 1 ? (
        <div data-print-hide className="mt-4 flex items-center justify-between text-sm text-muted">
          <Link
            href={buildHref({ page: page - 1 })}
            aria-disabled={page <= 1}
            className={page <= 1 ? "pointer-events-none opacity-40" : "hover:text-accent"}
          >
            ← Anterior
          </Link>
          <span>
            Página {page} de {pageCount}
          </span>
          <Link
            href={buildHref({ page: page + 1 })}
            aria-disabled={page >= pageCount}
            className={page >= pageCount ? "pointer-events-none opacity-40" : "hover:text-accent"}
          >
            Siguiente →
          </Link>
        </div>
      ) : null}
    </PrintDocumentShell>
  );
}
