import Link from "next/link";
import type { ReactNode } from "react";
import { formatChileDateTime } from "@/lib/chile-time";

export type AuditLogEntry = {
  id: number;
  createdAt: Date;
  userEmail: string;
  action: string;
  entity: string;
  event: string;
  detail: string | null;
};

export const AUDIT_COLUMNS = ["Fecha", "Usuario", "Acción", "Entidad", "Detalle"] as const;

function buildAuditParams(action: string, page: number): string {
  const query = new URLSearchParams();
  if (action) query.set("action", action);
  if (page > 1) query.set("page", String(page));
  return query.toString();
}

/** Construye la URL de /admin/auditoria conservando filtro de acción y paginación. */
export function buildAuditHref(
  currentAction: string,
  next: { page?: number; action?: string },
): string {
  const suffix = buildAuditParams(next.action ?? currentAction, next.page ?? 1);
  return suffix ? `/admin/auditoria?${suffix}` : "/admin/auditoria";
}

function AuditLogRoot({ children }: { children: ReactNode }) {
  return <section aria-label="Registro de auditoría">{children}</section>;
}

function AuditLogFrame({ children }: { children: ReactNode }) {
  return <div className="overflow-x-auto border border-line bg-bg">{children}</div>;
}

function AuditLogEmpty({ children = "Sin registros." }: { children?: ReactNode }) {
  return <p className="p-5 text-sm text-muted">{children}</p>;
}

function AuditLogTableElement({ children }: { children: ReactNode }) {
  return <table className="w-full min-w-160 text-left text-sm">{children}</table>;
}

function AuditLogHeader({ columns = AUDIT_COLUMNS }: { columns?: readonly string[] }) {
  return (
    <thead>
      <tr className="border-b border-line text-xs tracking-wider text-muted uppercase">
        {columns.map((column) => (
          <th key={column} className="px-4 py-3 font-medium">
            {column}
          </th>
        ))}
      </tr>
    </thead>
  );
}

function AuditLogBody({ children }: { children: ReactNode }) {
  return <tbody className="divide-y divide-line">{children}</tbody>;
}

function AuditLogRow({ entry }: { entry: AuditLogEntry }) {
  return (
    <tr>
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
  );
}

function PaginationLink({
  href,
  disabled,
  children,
}: {
  href: string;
  disabled: boolean;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      aria-disabled={disabled}
      className={disabled ? "pointer-events-none opacity-40" : "hover:text-accent"}
    >
      {children}
    </Link>
  );
}

function AuditLogPagination({
  page,
  pageCount,
  prevHref,
  nextHref,
}: {
  page: number;
  pageCount: number;
  prevHref: string;
  nextHref: string;
}) {
  if (pageCount <= 1) return null;
  return (
    <nav
      aria-label="Paginación de auditoría"
      className="mt-4 flex items-center justify-between text-sm text-muted"
    >
      <PaginationLink href={prevHref} disabled={page <= 1}>
        ← Anterior
      </PaginationLink>
      <span>
        Página {page} de {pageCount}
      </span>
      <PaginationLink href={nextHref} disabled={page >= pageCount}>
        Siguiente →
      </PaginationLink>
    </nav>
  );
}

/** Compound components para la tabla de auditoría y sus controles de paginación. */
export const AuditLogTable = {
  Root: AuditLogRoot,
  Frame: AuditLogFrame,
  Empty: AuditLogEmpty,
  Table: AuditLogTableElement,
  Header: AuditLogHeader,
  Body: AuditLogBody,
  Row: AuditLogRow,
  Pagination: AuditLogPagination,
};
