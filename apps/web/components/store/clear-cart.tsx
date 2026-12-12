"use client";

import { useEffect } from "react";
import { useCart } from "./cart-provider";

/**
 * Empties the cart once an order has been placed.
 *
 * The order is placed on the server and the shopper is sent straight to its
 * page, so the page they land on is what empties the cart: the cart lives in the
 * browser, and the request that placed the order cannot touch it.
 */
export function ClearCart() {
  const { clear } = useCart();
  useEffect(() => {
    clear();
  }, [clear]);
  return null;
}
