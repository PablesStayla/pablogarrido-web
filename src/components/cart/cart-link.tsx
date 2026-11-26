"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCart } from "@/components/cart/cart-provider";
import { Icon, icons } from "@/components/icons";

/** Rutas de compra: ahí el carrito siempre es útil, aunque esté vacío. */
function isShoppingRoute(pathname: string | null): boolean {
  return Boolean(pathname && /^\/(cursos|carrito)(\/|$)/.test(pathname));
}

function cartLabel(items: number): string {
  if (items === 0) return "Carrito";
  return `Carrito, ${items} producto${items === 1 ? "" : "s"}`;
}

function CartBadge({ items }: { items: number }) {
  if (items === 0) return null;
  return (
    <span
      aria-hidden="true"
      className="absolute -top-1.5 -right-1.5 flex min-w-5 items-center justify-center rounded-full bg-accent px-1 text-[10px] font-semibold text-bg"
    >
      {items}
    </span>
  );
}

/**
 * El encabezado lo ven sobre todo reclutadores: el carrito solo aparece si
 * tiene productos o en las rutas de compra, para no sumar ruido visual.
 */
export function CartLink() {
  const { count, ready } = useCart();
  const pathname = usePathname();
  // Antes de hidratar el carrito no se conoce su contenido: se cuenta como vacío.
  const items = ready ? count : 0;
  if (items === 0 && !isShoppingRoute(pathname)) return null;

  return (
    <Link
      href="/carrito"
      aria-label={cartLabel(items)}
      className="relative flex size-11 items-center justify-center rounded border border-line text-muted transition-colors hover:border-accent hover:text-accent"
    >
      <Icon path={icons.cart} />
      <CartBadge items={items} />
    </Link>
  );
}
