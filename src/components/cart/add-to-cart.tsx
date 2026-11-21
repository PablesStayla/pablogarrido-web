"use client";

import Link from "next/link";
import { useCart } from "@/components/cart/cart-provider";
import { Icon, icons } from "@/components/icons";
import { CART_LIMIT, type CartItem } from "@/lib/cart";

export function AddToCart({ item, compact = false }: { item: CartItem; compact?: boolean }) {
  const { add, count, has, ready } = useCart();
  const added = ready && has(item.type, item.id);
  const full = ready && !added && count >= CART_LIMIT;

  if (added) {
    return (
      <Link
        href="/carrito"
        className={
          compact
            ? "inline-flex items-center gap-1.5 border border-accent/50 px-3 py-1.5 text-xs font-medium text-accent hover:border-accent"
            : "inline-flex items-center justify-center gap-2 rounded-lg border border-accent/50 bg-accent/5 px-6 py-3 text-sm font-medium text-accent hover:border-accent"
        }
      >
        <Icon path={icons.check} className="size-3.5" />
        En el carrito · ver
      </Link>
    );
  }

  return (
    <button
      type="button"
      onClick={() => add(item)}
      disabled={!ready || full}
      className={
        compact
          ? "inline-flex items-center gap-1.5 border border-line px-3 py-1.5 text-xs font-medium text-muted transition-colors hover:border-accent hover:text-accent disabled:cursor-not-allowed disabled:opacity-50"
          : "inline-flex items-center justify-center gap-2 rounded-lg border border-accent bg-accent px-8 py-3 text-sm font-medium text-white transition-colors hover:bg-accent/90 disabled:cursor-not-allowed disabled:border-accent/30 disabled:opacity-50"
      }
    >
      <Icon path={icons.cart} className="size-3.5" />
      {full ? "Carrito lleno" : "Añadir al carrito"}
    </button>
  );
}
