"use client";

import Link from "next/link";
import { useCart } from "@/components/cart/cart-provider";
import { Icon, icons } from "@/components/icons";
import { CART_LIMIT, type CartItem } from "@/lib/cart";

type CartControlStyles = {
  addedClass: string;
  buttonClass: string;
};

function useCartItemStatus(item: CartItem) {
  const { add, count, has, ready } = useCart();
  const added = ready && has(item.type, item.id);
  const full = ready && !added && count >= CART_LIMIT;
  return { added, full, disabled: !ready || full, add };
}

function CartActionControl({ item, styles }: { item: CartItem; styles: CartControlStyles }) {
  const { added, full, disabled, add } = useCartItemStatus(item);

  if (added) {
    return (
      <Link href="/carrito" className={styles.addedClass}>
        <Icon path={icons.check} className="size-3.5" />
        En el carrito · ver
      </Link>
    );
  }

  return (
    <button
      type="button"
      onClick={() => add(item)}
      disabled={disabled}
      className={styles.buttonClass}
    >
      <Icon path={icons.cart} className="size-3.5" />
      {full ? "Carrito lleno" : "Añadir al carrito"}
    </button>
  );
}

const PRIMARY_STYLES: CartControlStyles = {
  addedClass:
    "inline-flex items-center justify-center gap-2 rounded-lg border border-accent/50 bg-accent/5 px-6 py-3 text-sm font-medium text-accent hover:border-accent",
  buttonClass:
    "inline-flex items-center justify-center gap-2 rounded-lg border border-accent bg-accent px-8 py-3 text-sm font-medium text-white transition-colors hover:bg-accent/90 disabled:cursor-not-allowed disabled:border-accent/30 disabled:opacity-50",
};

const COMPACT_STYLES: CartControlStyles = {
  addedClass:
    "inline-flex items-center gap-1.5 border border-accent/50 px-3 py-1.5 text-xs font-medium text-accent hover:border-accent",
  buttonClass:
    "inline-flex items-center gap-1.5 border border-line px-3 py-1.5 text-xs font-medium text-muted transition-colors hover:border-accent hover:text-accent disabled:cursor-not-allowed disabled:opacity-50",
};

/** Variante principal de compra (ficha individual de curso). */
export function AddToCartPrimaryButton({ item }: { item: CartItem }) {
  return <CartActionControl item={item} styles={PRIMARY_STYLES} />;
}

/** Variante compacta de compra (tarjetas del catálogo de cursos y plantillas). */
export function AddToCartCompactButton({ item }: { item: CartItem }) {
  return <CartActionControl item={item} styles={COMPACT_STYLES} />;
}
