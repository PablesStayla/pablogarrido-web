"use client";

import Link from "next/link";
import { useCart } from "@/components/cart/cart-provider";
import { Icon, icons } from "@/components/icons";

export function CartLink() {
  const { count, ready } = useCart();
  const label =
    ready && count > 0 ? `Carrito, ${count} producto${count === 1 ? "" : "s"}` : "Carrito";

  return (
    <Link
      href="/carrito"
      aria-label={label}
      className="relative flex size-11 items-center justify-center rounded border border-line text-muted transition-colors hover:border-accent hover:text-accent"
    >
      <Icon path={icons.cart} />
      {ready && count > 0 ? (
        <span
          aria-hidden="true"
          className="absolute -top-1.5 -right-1.5 flex min-w-5 items-center justify-center rounded-full bg-accent px-1 text-[10px] font-semibold text-bg"
        >
          {count}
        </span>
      ) : null}
    </Link>
  );
}
