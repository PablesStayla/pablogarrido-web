"use client";

import Link from "next/link";
import { useActionState, useEffect } from "react";
import { useCart } from "@/components/cart/cart-provider";
import { Icon, icons } from "@/components/icons";
import { type CheckoutState, startCheckout } from "@/lib/actions/checkout";
import { checkoutPayload } from "@/lib/cart";
import { formatClp } from "@/lib/money";

const TYPE_LABELS = { course: "Curso", template: "Plantilla" } as const;

export function CartView() {
  const { items, ready, total, remove } = useCart();
  if (!ready) return <CartLoading />;
  if (items.length === 0) return <CartEmpty />;
  return (
    <div className="grid gap-10 lg:grid-cols-[1.4fr_1fr]">
      <section aria-labelledby="carrito-productos">
        <h2 id="carrito-productos" className="sr-only">
          Productos en el carrito
        </h2>
        <CartItems items={items} total={total} remove={remove} />
      </section>

      <section aria-labelledby="carrito-datos" className="border border-line bg-bg p-6">
        <h2 id="carrito-datos" className="font-serif text-xl">
          Datos de compra
        </h2>
        <p className="mt-2 text-sm text-muted">
          Usaremos tu correo para enviarte el comprobante y coordinar el acceso.
        </p>
        <CheckoutForm items={items} total={total} />
      </section>
    </div>
  );
}

function CartLoading() {
  return (
    <p aria-busy="true" className="border border-line bg-bg p-6 text-sm text-muted">
      Cargando carrito…
    </p>
  );
}

function CartEmpty() {
  return (
    <div className="border border-line bg-bg p-8">
      <p className="text-muted">Tu carrito está vacío.</p>
      <Link
        href="/cursos"
        className="mt-4 inline-flex items-center gap-2 text-sm font-medium text-accent hover:underline"
      >
        Ver cursos y plantillas
      </Link>
    </div>
  );
}

type Cart = ReturnType<typeof useCart>;

function CartItems({ items, total, remove }: Pick<Cart, "items" | "total" | "remove">) {
  return (
    <>
      <ul className="divide-y divide-line border-y border-line">
        {items.map((item) => (
          <li
            key={`${item.type}:${item.id}`}
            className="flex items-start justify-between gap-4 py-5"
          >
            <div>
              <p className="text-[10px] font-medium text-accent">{TYPE_LABELS[item.type]}</p>
              <p className="mt-1 font-serif text-lg leading-snug">{item.title}</p>
              <p className="mt-1 text-sm text-muted">{formatClp(item.priceClp)}</p>
            </div>
            <button
              type="button"
              onClick={() => remove(item.type, item.id)}
              aria-label={`Quitar ${item.title} del carrito`}
              className="inline-flex min-h-11 min-w-11 items-center justify-center border border-line text-muted transition-colors hover:border-signal hover:text-signal"
            >
              <Icon path={icons.x} className="size-4" />
            </button>
          </li>
        ))}
      </ul>

      <div className="mt-5 flex items-baseline justify-between">
        <span className="text-sm text-muted">Total</span>
        <span className="font-serif text-2xl text-ink">{formatClp(total)}</span>
      </div>
    </>
  );
}

// El estado del checkout vive aquí: solo existe mientras hay productos que pagar.
function CheckoutForm({ items, total }: Pick<Cart, "items" | "total">) {
  const [state, formAction, pending] = useActionState<CheckoutState, FormData>(startCheckout, {});

  useEffect(() => {
    if (state.redirectTo) window.location.assign(state.redirectTo);
  }, [state.redirectTo]);

  return (
    <form action={formAction} className="mt-6 space-y-4" noValidate>
      <input type="hidden" name="items" value={JSON.stringify(checkoutPayload(items))} />
      <div aria-hidden="true" className="hidden">
        <label>
          Empresa
          <input name="empresa" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      <label className="block">
        <span className="mb-1.5 block text-xs font-medium text-muted">Nombre completo</span>
        <input
          name="buyerName"
          autoComplete="name"
          required
          aria-invalid={state.field === "buyerName" || undefined}
          className="w-full border border-line bg-bg px-3 py-2 text-sm text-ink placeholder:text-muted focus:border-accent"
        />
      </label>

      <label className="block">
        <span className="mb-1.5 block text-xs font-medium text-muted">Correo electrónico</span>
        <input
          name="buyerEmail"
          type="email"
          autoComplete="email"
          required
          aria-invalid={state.field === "buyerEmail" || undefined}
          className="w-full border border-line bg-bg px-3 py-2 text-sm text-ink placeholder:text-muted focus:border-accent"
        />
      </label>

      {state.error ? (
        <p role="alert" className="border border-signal/40 bg-signal/5 p-3 text-sm text-signal">
          {state.error}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={pending}
        className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-accent bg-accent px-6 py-3 text-sm font-medium text-white transition-colors hover:bg-accent/90 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {pending ? "Iniciando pago…" : `Pagar ${formatClp(total)}`}
      </button>

      <p className="text-xs leading-relaxed text-muted">
        Serás redirigido a Mercado Pago para pagar con tarjeta o transferencia. No almacenamos datos
        de tarjeta.
      </p>
    </form>
  );
}
