import { z } from "zod";

/**
 * Carrito digital: vive en localStorage del comprador y solo guarda ids de
 * producto. Los precios que se muestran son informativos; el cobro siempre se
 * calcula desde la base de datos al crear la compra.
 */

export const CART_LIMIT = 20;
export const CART_STORAGE_KEY = "pegm.cart.v1";

export const productTypeSchema = z.enum(["course", "template"]);
export type ProductType = z.infer<typeof productTypeSchema>;

export const cartItemSchema = z.object({
  type: productTypeSchema,
  id: z.number().int().positive(),
  slug: z.string().trim().min(1).max(120),
  title: z.string().trim().min(1).max(200),
  priceClp: z.number().int().nonnegative(),
});
export type CartItem = z.infer<typeof cartItemSchema>;

/** Lo único que el navegador puede enviar al checkout. */
export const checkoutItemSchema = z.object({
  type: productTypeSchema,
  id: z.number().int().positive(),
});
export type CheckoutItem = z.infer<typeof checkoutItemSchema>;

export function sameProduct(a: CheckoutItem, b: CheckoutItem): boolean {
  return a.type === b.type && a.id === b.id;
}

export function addCartItem(items: CartItem[], item: CartItem): CartItem[] {
  if (items.length >= CART_LIMIT) return items;
  if (items.some((current) => sameProduct(current, item))) return items;
  return [...items, item];
}

export function removeCartItem(
  items: CartItem[],
  target: Pick<CheckoutItem, "type" | "id">,
): CartItem[] {
  return items.filter((item) => !sameProduct(item, target));
}

export function cartTotal(items: CartItem[]): number {
  return items.reduce((total, item) => total + item.priceClp, 0);
}

export function cartCount(items: CartItem[]): number {
  return items.length;
}

/** Lectura defensiva de localStorage: JSON corrupto o versión inválida → carrito vacío. */
export function parseStoredCart(raw: string | null): CartItem[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    const result = z.array(cartItemSchema).max(CART_LIMIT).safeParse(parsed);
    if (!result.success) return [];
    const unique: CartItem[] = [];
    for (const item of result.data) {
      if (!unique.some((current) => sameProduct(current, item))) unique.push(item);
    }
    return unique;
  } catch {
    return [];
  }
}

/** Payload que viaja al servidor: solo tipo e id, nunca precios. */
export function checkoutPayload(items: readonly CheckoutItem[]): CheckoutItem[] {
  return items.map(({ type, id }) => ({ type, id }));
}
