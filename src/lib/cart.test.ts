import { describe, expect, it } from "vitest";
import {
  addCartItem,
  CART_LIMIT,
  type CartItem,
  cartTotal,
  checkoutPayload,
  parseStoredCart,
  removeCartItem,
} from "@/lib/cart";

const course: CartItem = {
  type: "course",
  id: 1,
  slug: "flotacion",
  title: "Flotación",
  priceClp: 49990,
};
const template: CartItem = {
  type: "template",
  id: 2,
  slug: "balance",
  title: "Balance de masa",
  priceClp: 9990,
};

describe("carrito", () => {
  it("agrega productos y evita duplicados del mismo tipo e id", () => {
    const once = addCartItem([], course);
    expect(once).toHaveLength(1);
    expect(addCartItem(once, { ...course, priceClp: 1 })).toHaveLength(1);
    expect(addCartItem(once, template)).toHaveLength(2);
  });

  it("distingue un curso de una plantilla con el mismo id", () => {
    const items = addCartItem(addCartItem([], course), { ...template, id: course.id });
    expect(items).toHaveLength(2);
  });

  it("respeta el límite del carrito", () => {
    const full = Array.from({ length: CART_LIMIT }, (_, index) => ({
      ...course,
      id: index + 1,
    }));
    expect(addCartItem(full, template)).toHaveLength(CART_LIMIT);
  });

  it("elimina solo el producto indicado", () => {
    const items = [course, template];
    expect(removeCartItem(items, { type: "course", id: 1 })).toEqual([template]);
  });

  it("suma el total y serializa solo ids para el checkout", () => {
    expect(cartTotal([course, template])).toBe(59980);
    expect(checkoutPayload([course, template])).toEqual([
      { type: "course", id: 1 },
      { type: "template", id: 2 },
    ]);
  });

  it("ignora almacenamiento corrupto o con forma inválida", () => {
    expect(parseStoredCart(null)).toEqual([]);
    expect(parseStoredCart("{no-json")).toEqual([]);
    expect(parseStoredCart(JSON.stringify([{ type: "course" }]))).toEqual([]);
    expect(parseStoredCart(JSON.stringify([course, course]))).toEqual([course]);
  });

  it("valida cada campo como el esquema anterior: un ítem inválido vacía el carrito", () => {
    const invalid: unknown[] = [
      null,
      "texto",
      { ...course, type: "libro" },
      { ...course, id: 0 },
      { ...course, id: 1.5 },
      { ...course, id: "1" },
      { ...course, slug: "   " },
      { ...course, slug: "x".repeat(121) },
      { ...course, title: 42 },
      { ...course, title: "x".repeat(201) },
      { ...course, priceClp: -1 },
      { ...course, priceClp: 10.5 },
    ];
    for (const item of invalid) {
      expect(parseStoredCart(JSON.stringify([template, item]))).toEqual([]);
    }
    expect(parseStoredCart(JSON.stringify({ items: [course] }))).toEqual([]);
  });

  it("recorta textos, descarta campos ajenos y respeta el límite", () => {
    const stored = [{ ...course, slug: "  flotacion ", title: " Flotación ", extra: "fuera" }];
    expect(parseStoredCart(JSON.stringify(stored))).toEqual([course]);
    expect(parseStoredCart(JSON.stringify([{ ...template, priceClp: 0 }]))).toEqual([
      { ...template, priceClp: 0 },
    ]);
    const tooMany = Array.from({ length: CART_LIMIT + 1 }, (_, index) => ({
      ...course,
      id: index + 1,
    }));
    expect(parseStoredCart(JSON.stringify(tooMany))).toEqual([]);
  });
});
