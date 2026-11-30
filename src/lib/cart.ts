/**
 * Carrito digital: vive en localStorage del comprador y solo guarda ids de
 * producto. Los precios que se muestran son informativos; el cobro siempre se
 * calcula desde la base de datos al crear la compra.
 *
 * Este módulo lo importa el CartProvider del layout público, así que viaja en
 * el JS de todas las páginas: se mantiene sin Zod a propósito (~32 KB gzip
 * menos en el navegador). Los esquemas Zod del checkout viven en
 * `@/lib/validation`, que solo usa el servidor.
 */

export const CART_LIMIT = 20;
export const CART_STORAGE_KEY = "pegm.cart.v1";

export const PRODUCT_TYPES = ["course", "template"] as const;
export type ProductType = (typeof PRODUCT_TYPES)[number];

export type CartItem = {
  type: ProductType;
  id: number;
  slug: string;
  title: string;
  priceClp: number;
};

/** Lo único que el navegador puede enviar al checkout. */
export type CheckoutItem = { type: ProductType; id: number };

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
/** Primera aparición de cada producto, en orden. */
function uniqueItems(items: CartItem[]): CartItem[] {
  const unique: CartItem[] = [];
  for (const item of items) {
    if (!unique.some((current) => sameProduct(current, item))) unique.push(item);
  }
  return unique;
}

function isProductType(value: unknown): value is ProductType {
  return PRODUCT_TYPES.includes(value as ProductType);
}

/** Texto recortado con longitud 1..max; null si no cumple. */
function boundedText(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  const text = value.trim();
  return text.length >= 1 && text.length <= max ? text : null;
}

/** Entero ≥ min; null si no cumple. */
function integerAtLeast(value: unknown, min: number): number | null {
  return Number.isInteger(value) && (value as number) >= min ? (value as number) : null;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null ? (value as Record<string, unknown>) : null;
}

/** Valida y normaliza un ítem guardado; descarta campos ajenos. Null si es inválido. */
export function toCartItem(value: unknown): CartItem | null {
  const record = asRecord(value);
  if (!record || !isProductType(record.type)) return null;
  const item = {
    type: record.type,
    id: integerAtLeast(record.id, 1),
    slug: boundedText(record.slug, 120),
    title: boundedText(record.title, 200),
    priceClp: integerAtLeast(record.priceClp, 0),
  };
  return Object.values(item).includes(null) ? null : (item as CartItem);
}

/**
 * Todos los ítems válidos, o null si la lista no es un arreglo, supera el límite
 * o algún ítem es inválido (un ítem inválido invalida el carrito completo).
 */
function allCartItems(data: unknown): CartItem[] | null {
  if (!Array.isArray(data) || data.length > CART_LIMIT) return null;
  const items = data.map(toCartItem);
  return items.includes(null) ? null : (items as CartItem[]);
}

export function parseStoredCart(raw: string | null): CartItem[] {
  if (!raw) return [];
  try {
    return uniqueItems(allCartItems(JSON.parse(raw)) ?? []);
  } catch {
    return [];
  }
}

/** Payload que viaja al servidor: solo tipo e id, nunca precios. */
export function checkoutPayload(items: readonly CheckoutItem[]): CheckoutItem[] {
  return items.map(({ type, id }) => ({ type, id }));
}
