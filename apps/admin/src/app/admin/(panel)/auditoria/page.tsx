import type { Metadata } from "next";
import Link from "next/link";
import { AuditLogTable, buildAuditHref } from "@/components/admin/audit-log-table";
import { PageHeader } from "@/components/admin/ui";
import { Icon, icons } from "@/components/icons";
import { requireAdminPage } from "@/lib/admin-session";
import { adminAuditLog, adminDistinctAuditActions } from "@/lib/data";

export const metadata: Metadata = {
  title: "Auditoría",
  robots: { index: false },
};

function parseAuditQuery(params: { page?: string; action?: string }) {
  const action = typeof params.action === "string" ? params.action : "";
  const page = Number(params.page ?? "1") || 1;
  return { action, page };
}

function ActionFilterChip({
  href,
  active,
  label,
}: {
  href: string;
  active: boolean;
  label: string;
}) {
  return (
    <Link
      href={href}
      className={`border px-3 py-1 text-xs ${
        active ? "border-accent text-accent" : "border-line text-muted hover:text-accent"
      }`}
    >
      {label}
    </Link>
  );
}

type AuditData = Awaited<ReturnType<typeof adminAuditLog>>;

function AuditFilters({ actions, action }: { actions: string[]; action: string }) {
  return (
    <div className="mb-4 flex flex-wrap gap-2">
      <ActionFilterChip
        href={buildAuditHref(action, { action: "" })}
        active={action === ""}
        label="Todas"
      />
      {actions.map((item) => (
        <ActionFilterChip
          key={item}
          href={buildAuditHref(action, { action: item })}
          active={item === action}
          label={item}
        />
      ))}
    </div>
  );
}

function AuditTable({ data, action }: { data: AuditData; action: string }) {
  const { rows, page, pageCount } = data;
  return (
    <AuditLogTable.Root>
      <AuditLogTable.Frame>
        {rows.length === 0 ? (
          <AuditLogTable.Empty />
        ) : (
          <AuditLogTable.Table>
            <AuditLogTable.Header />
            <AuditLogTable.Body>
              {rows.map((entry) => (
                <AuditLogTable.Row key={entry.id} entry={entry} />
              ))}
            </AuditLogTable.Body>
          </AuditLogTable.Table>
        )}
      </AuditLogTable.Frame>

      <AuditLogTable.Pagination
        page={page}
        pageCount={pageCount}
        prevHref={buildAuditHref(action, { page: page - 1 })}
        nextHref={buildAuditHref(action, { page: page + 1 })}
      />
    </AuditLogTable.Root>
  );
}

export default async function AdminAuditPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; action?: string }>;
}) {
  await requireAdminPage();
  const { action, page: requestedPage } = parseAuditQuery(await searchParams);

  const [data, actions] = await Promise.all([
    adminAuditLog({ page: requestedPage, action }),
    adminDistinctAuditActions(),
  ]);

  return (
    <>
      <PageHeader
        title="Auditoría"
        description={`Registro de todas las acciones realizadas en el panel (${data.total} entradas).`}
      >
        <a
          href="/admin/exportar/csv?entity=audit"
          className="inline-flex min-h-11 items-center gap-1.5 border border-line bg-bg px-3.5 text-xs text-muted transition-colors hover:border-accent hover:text-accent"
        >
          <Icon path={icons.download} className="size-3.5" />
          Exportar CSV
        </a>
      </PageHeader>

      <AuditFilters actions={actions} action={action} />
      <AuditTable data={data} action={action} />
    </>
  );
}
