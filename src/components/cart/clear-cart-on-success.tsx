"use client";

import { useEffect } from "react";
import { useCartActions } from "@/components/cart/cart-provider";

export function ClearCartOnSuccess() {
  const { clear } = useCartActions();
  useEffect(() => clear(), [clear]);
  return null;
}
