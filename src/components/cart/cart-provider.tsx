"use client";

import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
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

type CartContextValue = {
  items: CartItem[];
  ready: boolean;
  count: number;
  total: number;
  has: (type: CartItem["type"], id: number) => boolean;
  add: (item: CartItem) => void;
  remove: (type: CartItem["type"], id: number) => void;
  clear: () => void;
};

const CartContext = createContext<CartContextValue | null>(null);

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

  const clear = useCallback(() => setItems([]), []);

  const value = useMemo<CartContextValue>(
    () => ({
      items,
      ready,
      count: cartCount(items),
      total: cartTotal(items),
      has: (type, id) => items.some((item) => item.type === type && item.id === id),
      add: (item) => setItems((current) => addCartItem(current, item)),
      remove: (type, id) => setItems((current) => removeCartItem(current, { type, id })),
      clear,
    }),
    [items, ready, clear],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const context = useContext(CartContext);
  if (!context) throw new Error("useCart debe usarse dentro de CartProvider");
  return context;
}
