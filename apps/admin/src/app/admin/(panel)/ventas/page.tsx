import type { Metadata } from "next";
import Link from "next/link";
import { ListToolbar } from "@/components/admin/list-toolbar";
import { SubmitButton } from "@/components/admin/submit-button";
import { Field, FormField, PageHeader } from "@/components/admin/ui";
import { Icon, icons } from "@/components/icons";
import {
  createManualPurchase,
  retryPurchaseConfirmation,
  updatePurchaseStatus,
} from "@/lib/actions/sales";
import { requireAdminPage } from "@/lib/admin-session";
import { formatChileDateTime } from "@/lib/chile-time";
import {
  adminAllCourses,
  adminAllPurchases,
  adminAllTemplates,
  adminPurchaseStats,
  adminRecentPaymentEvents,
  type CourseRow,
  type PaymentEventRow,
  type PurchaseWithItems,
  type TemplateRow,
} from "@/lib/data";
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

function SaleStatusForm({ sale }: { sale: PurchaseWithItems }) {
  return (
    <form action={updatePurchaseStatus} className="flex items-center gap-2">
      <input type="hidden" name="id" value={sale.id} />
      <label className="sr-only" htmlFor={`sale-status-${sale.id}`}>
        Cambiar estado de compra #{sale.id}
      </label>
      <select
        id={`sale-status-${sale.id}`}
        name="status"
        defaultValue={sale.status}
        className="h-9 border border-line bg-bg px-2.5 text-xs text-ink focus:border-accent focus:outline-none"
      >
        <option value="approved">Aprobada</option>
        <option value="pending">Pendiente</option>
        <option value="rejected">Rechazada</option>
        <option value="cancelled">Cancelada</option>
        <option value="refunded">Reembolsada</option>
      </select>
      <button
        type="submit"
        className="inline-flex h-9 items-center border border-line px-3 text-xs text-muted transition-colors hover:border-accent hover:text-accent"
      >
        Guardar estado
      </button>
    </form>
  );
}

function SaleRetryButton({ sale, canRetry }: { sale: PurchaseWithItems; canRetry: boolean }) {
  const retryable = isPurchaseStatus(sale.status) && RETRYABLE.includes(sale.status);
  if (!canRetry || !retryable) return null;
  return (
    <form action={retryPurchaseConfirmation}>
      <input type="hidden" name="id" value={sale.id} />
      <button
        type="submit"
        className="inline-flex h-9 items-center gap-1.5 border border-line px-3 text-xs text-muted transition-colors hover:border-accent hover:text-accent"
      >
        <Icon path={icons.refresh} className="size-3.5" />
        Reintentar confirmación MP
      </button>
    </form>
  );
}

function SaleCard({ sale, canRetry }: { sale: PurchaseWithItems; canRetry: boolean }) {
  const sourceLabel = sale.source === "manual" ? "Manual" : "Mercado Pago";
  const paymentNote = sale.mpPaymentId ? `Pago MP ${sale.mpPaymentId}` : "Sin pago MP asociado";

  return (
    <article className="border border-line bg-bg p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-medium">
            {sale.buyerName}{" "}
            <span className="ml-1.5 border border-line px-1.5 py-0.5 text-[10px] tracking-wider text-muted uppercase">
              {sourceLabel}
            </span>
          </p>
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
        <span>{paymentNote}</span>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-line pt-4">
        <SaleStatusForm sale={sale} />
        <SaleRetryButton sale={sale} canRetry={canRetry} />
      </div>
    </article>
  );
}

function ManualSaleForm({
  courses,
  templates,
}: {
  courses: CourseRow[];
  templates: TemplateRow[];
}) {
  return (
    <form action={createManualPurchase} className="grid gap-4 sm:grid-cols-2">
      <Field label="Nombre del comprador" name="buyerName" required />
      <Field label="Correo del comprador" name="buyerEmail" type="email" required />
      <FormField.Root>
        <FormField.Label htmlFor="manual-product-type">Tipo de producto</FormField.Label>
        <FormField.Select
          id="manual-product-type"
          name="productType"
          defaultValue={courses.length > 0 ? "course" : "template"}
        >
          {courses.length > 0 ? <option value="course">Curso</option> : null}
          {templates.length > 0 ? <option value="template">Plantilla</option> : null}
        </FormField.Select>
      </FormField.Root>
      <FormField.Root>
        <FormField.Label htmlFor="manual-product-id">Producto</FormField.Label>
        <FormField.Select id="manual-product-id" name="productId">
          {courses.map((c) => (
            <option key={`c-${c.id}`} value={c.id}>
              [Curso] {c.title} ({formatClp(c.priceClp)})
            </option>
          ))}
          {templates.map((tpl) => (
            <option key={`t-${tpl.id}`} value={tpl.id}>
              [Plantilla] {tpl.title} ({formatClp(tpl.priceClp)})
            </option>
          ))}
        </FormField.Select>
      </FormField.Root>
      <div className="sm:col-span-2">
        <Field
          label="Monto CLP personalizado (opcional)"
          name="customAmountClp"
          type="number"
          min="0"
          placeholder="Vacío = precio de catálogo · 0 = cortesía"
          hint="Útil para transferencias bancarias directas, descuentos o accesos de cortesía."
        />
      </div>
      <div className="sm:col-span-2">
        <SubmitButton>Registrar compra aprobada</SubmitButton>
      </div>
    </form>
  );
}

function ManualSaleSection({
  courses,
  templates,
}: {
  courses: CourseRow[];
  templates: TemplateRow[];
}) {
  const hasCatalog = courses.length > 0 || templates.length > 0;
  return (
    <details className="mb-8 border border-line bg-bg">
      <summary className="cursor-pointer px-5 py-3.5 text-sm font-medium select-none">
        + Registrar venta manual o cortesía
      </summary>
      <div className="border-t border-line p-5">
        {hasCatalog ? (
          <ManualSaleForm courses={courses} templates={templates} />
        ) : (
          <p className="text-sm text-muted">
            Crea al menos un curso o plantilla antes de registrar ventas manuales.
          </p>
        )}
      </div>
    </details>
  );
}

function PaymentEventsLog({ events }: { events: PaymentEventRow[] }) {
  return (
    <details className="mt-10 border border-line bg-bg">
      <summary className="cursor-pointer px-5 py-3.5 text-sm font-medium select-none">
        Bitácora de webhooks de Mercado Pago ({events.length})
      </summary>
      <div className="border-t border-line">
        {events.length === 0 ? (
          <p className="p-5 text-sm text-muted">Aún no se han recibido eventos de webhook.</p>
        ) : (
          <ul className="divide-y divide-line">
            {events.map((ev) => (
              <li
                key={ev.id}
                className="flex flex-wrap items-baseline justify-between gap-3 px-5 py-3 text-xs"
              >
                <div className="space-y-0.5">
                  <p className="font-medium text-ink">
                    {ev.topic} · Pago {ev.mpPaymentId ?? "—"}
                  </p>
                  <p className="text-muted">
                    Firma: {ev.signatureValid ? "válida" : "inválida"} · Estado:{" "}
                    {ev.processed ? "procesado" : "pendiente/error"}
                    {ev.error ? ` · ${ev.error}` : ""}
                  </p>
                </div>
                <span className="text-muted">{formatChileDateTime(ev.receivedAt)}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </details>
  );
}

function buildSalesQs(query: string, extra: Record<string, string | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries({ q: query || undefined, ...extra })) {
    if (value) search.set(key, value);
  }
  const text = search.toString();
  return text ? `?${text}` : "";
}

function buildSalesFilters(
  query: string,
  status: PurchaseStatus | undefined,
  counts: { all: number; approved: number; pending: number },
) {
  return [
    {
      label: `Todas (${counts.all})`,
      href: `/admin/ventas${buildSalesQs(query, { status: undefined })}`,
      active: !status,
    },
    {
      label: `Aprobadas (${counts.approved})`,
      href: `/admin/ventas${buildSalesQs(query, { status: "approved" })}`,
      active: status === "approved",
    },
    {
      label: `Pendientes (${counts.pending})`,
      href: `/admin/ventas${buildSalesQs(query, { status: "pending" })}`,
      active: status === "pending",
    },
    {
      label: "Rechazadas",
      href: `/admin/ventas${buildSalesQs(query, { status: "rejected" })}`,
      active: status === "rejected",
    },
    {
      label: "Reembolsadas",
      href: `/admin/ventas${buildSalesQs(query, { status: "refunded" })}`,
      active: status === "refunded",
    },
  ];
}

function SalesList({
  sales,
  query,
  canRetry,
}: {
  sales: PurchaseWithItems[];
  query: string;
  canRetry: boolean;
}) {
  if (sales.length === 0) {
    return (
      <p className="border border-line bg-bg p-5 text-sm text-muted">
        {query
          ? `No hay compras que coincidan con “${query}”.`
          : "Todavía no hay compras registradas."}
      </p>
    );
  }
  return (
    <div className="space-y-4">
      {sales.map((sale) => (
        <SaleCard key={sale.id} sale={sale} canRetry={canRetry} />
      ))}
    </div>
  );
}

function parseSalesParams(params: { status?: string; q?: string }) {
  const query = params.q ?? "";
  const status = params.status && isPurchaseStatus(params.status) ? params.status : undefined;
  return { query, status, clearHref: status ? `/admin/ventas?status=${status}` : "/admin/ventas" };
}

export default async function AdminSalesPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; q?: string }>;
}) {
  await requireAdminPage();
  const { query, status, clearHref } = parseSalesParams(await searchParams);

  const [all, sales, stats, courses, templates, events] = await Promise.all([
    adminAllPurchases(),
    adminAllPurchases({ status, query }),
    adminPurchaseStats(),
    adminAllCourses(),
    adminAllTemplates(),
    adminRecentPaymentEvents(20),
  ]);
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
        description="Compras de cursos y plantillas por Mercado Pago o registro manual."
      >
        <a
          href="/admin/exportar/csv?entity=sales"
          className="inline-flex min-h-11 items-center gap-1.5 border border-line bg-bg px-3.5 text-xs text-muted transition-colors hover:border-accent hover:text-accent"
        >
          <Icon path={icons.download} className="size-3.5" />
          Exportar CSV
        </a>
      </PageHeader>

      <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((card) => (
          <div key={card.label} className="border border-line bg-bg p-5">
            <p className="text-xs tracking-wider text-muted uppercase">{card.label}</p>
            <p className="mt-2 font-serif text-2xl">{card.value}</p>
          </div>
        ))}
      </div>

      <ManualSaleSection courses={courses} templates={templates} />

      <ListToolbar
        query={query}
        placeholder="Buscar por nombre o correo…"
        hidden={{ status }}
        clearHref={clearHref}
        filters={buildSalesFilters(query, status, {
          all: all.length,
          approved: stats.approved,
          pending: stats.pending,
        })}
      />

      <SalesList sales={sales} query={query} canRetry={mpConfigured()} />
      <PaymentEventsLog events={events} />

      <p className="mt-6 text-xs text-muted">
        La confirmación automática llega por webhook. Para revisar integraciones ve al{" "}
        <Link href="/admin/sistema" className="text-accent underline underline-offset-4">
          Centro del sistema
        </Link>
        .
      </p>
    </>
  );
}
