import type { Metadata } from "next";
import Link from "next/link";
import { ListToolbar } from "@/components/admin/list-toolbar";
import { PageHeader } from "@/components/admin/ui";
import { Icon, icons } from "@/components/icons";
import { retryPurchaseConfirmation } from "@/lib/actions/sales";
import { requireAdminPage } from "@/lib/admin-session";
import { formatChileDateTime } from "@/lib/chile-time";
import { adminAllPurchases, adminPurchaseStats, type PurchaseWithItems } from "@/lib/data";
import { mpConfigured } from "@/lib/mercadopago";
import { formatClp } from "@/lib/money";
import { isPurchaseStatus, PURCHASE_STATUS_LABELS, type PurchaseStatus } from "@/lib/purchases";

export const metadata: Metadata = {
  title: "Ventas",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

const STATUS_STYLES: Record<PurchaseStatus, string> = {
  approved: "border-accent/50 text-accent",
  pending: "border-line text-muted",
  rejected: "border-signal/50 text-signal",
  cancelled: "border-line text-muted",
  refunded: "border-line text-muted",
};

const RETRYABLE: PurchaseStatus[] = ["pending", "rejected", "cancelled"];

function StatusBadge({ status }: { status: string }) {
  if (!isPurchaseStatus(status)) {
    return <span className="border border-line px-2 py-0.5 text-[10px] uppercase">{status}</span>;
  }
  return (
    <span
      className={`border px-2 py-0.5 text-[10px] font-medium tracking-wider uppercase ${STATUS_STYLES[status]}`}
    >
      {PURCHASE_STATUS_LABELS[status]}
    </span>
  );
}

function SaleCard({ sale, canRetry }: { sale: PurchaseWithItems; canRetry: boolean }) {
  const retryable = isPurchaseStatus(sale.status) && RETRYABLE.includes(sale.status);

  return (
    <article className="border border-line bg-bg p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-medium">{sale.buyerName}</p>
          <a
            href={`mailto:${sale.buyerEmail}`}
            className="mt-0.5 inline-block text-sm text-accent underline underline-offset-4"
          >
            {sale.buyerEmail}
          </a>
        </div>
        <div className="flex items-center gap-3">
          <StatusBadge status={sale.status} />
          <span className="font-serif text-lg">{formatClp(sale.amountClp)}</span>
        </div>
      </div>

      <ul className="mt-4 space-y-1 border-t border-line pt-3 text-sm">
        {sale.items.map((item) => (
          <li key={item.id} className="flex justify-between gap-4">
            <span>{item.title}</span>
            <span className="shrink-0 text-xs text-muted">{formatClp(item.unitPriceClp)}</span>
          </li>
        ))}
      </ul>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
        <span>{formatChileDateTime(sale.createdAt)}</span>
        <span>{sale.mpPaymentId ? `Pago MP ${sale.mpPaymentId}` : "Sin pago asociado"}</span>
      </div>

      {canRetry && retryable ? (
        <form action={retryPurchaseConfirmation} className="mt-4">
          <input type="hidden" name="id" value={sale.id} />
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 border border-line px-3 py-1.5 text-xs text-muted transition-colors hover:border-accent hover:text-accent"
          >
            <Icon path={icons.check} className="size-3.5" />
            Reintentar confirmación
          </button>
        </form>
      ) : null}
    </article>
  );
}

export default async function AdminSalesPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; q?: string }>;
}) {
  await requireAdminPage();
  const { status: filter, q } = await searchParams;
  const query = q ?? "";
  const status = filter && isPurchaseStatus(filter) ? filter : undefined;

  const [all, sales, stats] = await Promise.all([
    adminAllPurchases(),
    adminAllPurchases({ status, query }),
    adminPurchaseStats(),
  ]);
  const canRetry = mpConfigured();

  const qs = (extra: Record<string, string | undefined>) => {
    const search = new URLSearchParams();
    for (const [key, value] of Object.entries({ q: query || undefined, ...extra })) {
      if (value) search.set(key, value);
    }
    const text = search.toString();
    return text ? `?${text}` : "";
  };

  const cards = [
    { label: "Ingresos aprobados", value: formatClp(stats.revenueClp) },
    { label: "Ingresos del mes", value: formatClp(stats.monthRevenueClp) },
    { label: "Compras aprobadas", value: String(stats.approved) },
    { label: "Compras pendientes", value: String(stats.pending) },
  ];

  return (
    <>
      <PageHeader
        title="Ventas"
        description="Compras de cursos y plantillas confirmadas por Mercado Pago."
      />

      <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((card) => (
          <div key={card.label} className="border border-line bg-bg p-5">
            <p className="text-xs tracking-wider text-muted uppercase">{card.label}</p>
            <p className="mt-2 font-serif text-2xl">{card.value}</p>
          </div>
        ))}
      </div>

      <ListToolbar
        query={query}
        placeholder="Buscar por nombre o correo…"
        hidden={{ status }}
        clearHref={`/admin/ventas${status ? `?status=${status}` : ""}`}
        filters={[
          {
            label: `Todas (${all.length})`,
            href: `/admin/ventas${qs({ status: undefined })}`,
            active: !status,
          },
          {
            label: `Aprobadas (${stats.approved})`,
            href: `/admin/ventas${qs({ status: "approved" })}`,
            active: status === "approved",
          },
          {
            label: `Pendientes (${stats.pending})`,
            href: `/admin/ventas${qs({ status: "pending" })}`,
            active: status === "pending",
          },
          {
            label: "Rechazadas",
            href: `/admin/ventas${qs({ status: "rejected" })}`,
            active: status === "rejected",
          },
          {
            label: "Reembolsadas",
            href: `/admin/ventas${qs({ status: "refunded" })}`,
            active: status === "refunded",
          },
        ]}
      />

      <div className="space-y-4">
        {sales.length === 0 ? (
          <p className="border border-line bg-bg p-5 text-sm text-muted">
            {query
              ? `No hay compras que coincidan con “${query}”.`
              : "Todavía no hay compras registradas."}
          </p>
        ) : (
          sales.map((sale) => <SaleCard key={sale.id} sale={sale} canRetry={canRetry} />)
        )}
      </div>

      <p className="mt-6 text-xs text-muted">
        La confirmación llega por webhook. Si una compra quedó pendiente, puedes reintentar la
        consulta del pago con Mercado Pago desde su ficha.{" "}
        <Link href="/admin/ajustes" className="text-accent underline underline-offset-4">
          Revisar credenciales
        </Link>
        .
      </p>
    </>
  );
}
