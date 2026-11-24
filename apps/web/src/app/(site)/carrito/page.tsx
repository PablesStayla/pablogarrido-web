import type { Metadata } from "next";
import { CartView } from "@/components/cart/cart-view";

export const metadata: Metadata = {
  title: "Carrito",
  robots: { index: false, follow: false },
};

export default function CarritoPage() {
  return (
    <div className="mx-auto max-w-5xl px-6 py-20 md:py-28">
      <p className="text-xs font-medium tracking-[0.25em] text-accent uppercase">Compra</p>
      <h1 className="mt-4 mb-12 font-serif text-4xl tracking-tight md:text-6xl">
        Carrito<span className="text-accent">.</span>
      </h1>
      <CartView />
    </div>
  );
}
