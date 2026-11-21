import type { Metadata } from "next";
import Link from "next/link";
import { ClearCartOnSuccess } from "@/components/cart/clear-cart-on-success";
import { getPurchaseByPublicToken } from "@/lib/data";
import { formatClp } from "@/lib/money";
import { isPurchaseStatus, type PurchaseStatus } from "@/lib/purchases";

export const metadata: Metadata = {
  title: "Gracias",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

const TYPE_LABELS = { course: "Curso", template: "Plantilla" } as const;

type Outcome = "approved" | "pending" | "failed" | "refunded" | "missing";

function outcomeOf(status: PurchaseStatus | null, estado: string | undefined): Outcome {
  if (!status) return "missing";
  if (status === "approved") return "approved";
  if (status === "refunded") return "refunded";
  if (status === "rejected" || status === "cancelled" || estado === "fallido") return "failed";
  return "pending";
}

const COPY: Record<Outcome, { title: string; message: string }> = {
  approved: {
    title: "Pago aprobado.",
    message:
      "Gracias por tu compra. Enviaremos las instrucciones de acceso al correo que registraste.",
  },
  pending: {
    title: "Pago en proceso.",
    message:
      "Mercado Pago aún está confirmando la operación. Si ya pagaste, el acceso llegará a tu correo en cuanto se acredite; puedes actualizar esta página en unos minutos.",
  },
  failed: {
    title: "Pago no completado.",
    message:
      "La operación no se completó y no se realizó ningún cobro. Puedes intentarlo de nuevo desde el carrito.",
  },
  refunded: {
    title: "Pago reembolsado.",
    message: "La compra fue reembolsada. Si tienes dudas, escríbeme y lo revisamos juntos.",
  },
  missing: {
    title: "Compra no encontrada.",
    message:
      "No encontramos una compra asociada a este enlace. Revisa el correo de confirmación o vuelve al catálogo.",
  },
};

export default async function GraciasPage({
  searchParams,
}: {
  searchParams: Promise<{ purchase?: string; estado?: string }>;
}) {
  const { purchase: token, estado } = await searchParams;

  let data: Awaited<ReturnType<typeof getPurchaseByPublicToken>> = null;
  if (token) {
    try {
      data = await getPurchaseByPublicToken(token);
    } catch {
      data = null;
    }
  }

  const status: PurchaseStatus | null =
    data && isPurchaseStatus(data.purchase.status) ? data.purchase.status : null;
  const outcome = outcomeOf(status, estado);
  const copy = COPY[outcome];

  return (
    <div className="mx-auto max-w-3xl px-6 py-20 md:py-28">
      <p className="text-xs font-medium tracking-[0.25em] text-accent uppercase">Compra</p>
      <h1 className="mt-4 font-serif text-4xl tracking-tight md:text-6xl">
        {copy.title.replace(/\.$/, "")}
        <span className="text-accent">.</span>
      </h1>
      <p className="mt-6 max-w-2xl leading-relaxed text-muted">{copy.message}</p>

      {data ? (
        <section className="mt-12 border border-line" aria-label="Detalle de la compra">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-4 text-xs">
            <span className="font-medium tracking-[0.15em] text-muted uppercase">
              Compra #{data.purchase.id}
            </span>
            <span className="text-muted">{data.purchase.buyerEmail}</span>
          </div>
          <ul className="divide-y divide-line">
            {data.items.map((item) => (
              <li key={item.id} className="flex items-baseline justify-between gap-4 px-5 py-4">
                <div>
                  <p className="font-medium">{item.title}</p>
                  <p className="mt-0.5 text-xs text-muted">
                    {TYPE_LABELS[item.productType as keyof typeof TYPE_LABELS] ?? "Producto"}
                  </p>
                </div>
                <span className="text-sm text-muted">{formatClp(item.unitPriceClp)}</span>
              </li>
            ))}
          </ul>
          <div className="flex items-baseline justify-between border-t border-line px-5 py-4">
            <span className="text-sm font-medium">Total</span>
            <span className="font-serif text-xl">{formatClp(data.purchase.amountClp)}</span>
          </div>
        </section>
      ) : null}

      {outcome === "approved" ? <ClearCartOnSuccess /> : null}

      <div className="mt-10 flex flex-wrap gap-4">
        {outcome === "failed" ? (
          <Link
            href="/carrito"
            className="inline-flex items-center justify-center rounded-lg border border-accent bg-accent px-6 py-3 text-sm font-medium text-white transition-colors hover:bg-accent/90"
          >
            Volver al carrito
          </Link>
        ) : null}
        <Link
          href="/cursos"
          className="inline-flex items-center justify-center rounded-lg border border-line px-6 py-3 text-sm font-medium text-ink transition-colors hover:border-accent hover:text-accent"
        >
          Ver cursos y plantillas
        </Link>
      </div>
    </div>
  );
}
