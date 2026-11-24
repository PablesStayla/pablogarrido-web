"use client";

import {
  createContext,
  type ReactNode,
  use,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  addCartItem,
  CART_STORAGE_KEY,
  type CartItem,
  cartCount,
  cartTotal,
  parseStoredCart,
  removeCartItem,
} from "@/lib/cart";

export type CartActions = {
  add: (item: CartItem) => void;
  remove: (type: CartItem["type"], id: number) => void;
  clear: () => void;
};

export type CartContextValue = CartActions & {
  items: CartItem[];
  ready: boolean;
  count: number;
  total: number;
  has: (type: CartItem["type"], id: number) => boolean;
};

const CartContext = createContext<CartContextValue | null>(null);
const CartActionsContext = createContext<CartActions | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setItems(parseStoredCart(window.localStorage.getItem(CART_STORAGE_KEY)));
    setReady(true);
  }, []);

  useEffect(() => {
    if (ready) window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
  }, [items, ready]);

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === CART_STORAGE_KEY) setItems(parseStoredCart(event.newValue));
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const add = useCallback((item: CartItem) => {
    setItems((current) => addCartItem(current, item));
  }, []);

  const remove = useCallback((type: CartItem["type"], id: number) => {
    setItems((current) => removeCartItem(current, { type, id }));
  }, []);

  const clear = useCallback(() => setItems([]), []);

  const actions = useMemo<CartActions>(() => ({ add, remove, clear }), [add, remove, clear]);

  const value = useMemo<CartContextValue>(
    () => ({
      items,
      ready,
      count: cartCount(items),
      total: cartTotal(items),
      has: (type, id) => items.some((item) => item.type === type && item.id === id),
      ...actions,
    }),
    [items, ready, actions],
  );

  return (
    <CartActionsContext value={actions}>
      <CartContext value={value}>{children}</CartContext>
    </CartActionsContext>
  );
}

/** Acciones estables del carrito (no re-renderiza al cambiar los ítems). */
export function useCartActions(): CartActions {
  const actions = use(CartActionsContext);
  if (!actions) throw new Error("useCartActions debe usarse dentro de CartProvider");
  return actions;
}

export function useCart(): CartContextValue {
  const context = use(CartContext);
  if (!context) throw new Error("useCart debe usarse dentro de CartProvider");
  return context;
}
