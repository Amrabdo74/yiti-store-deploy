import type { PlaceOrderInput } from "@yiti/shared";
import { apiFetch } from "./client";

export type PricedCartLine = {
  productId: number;
  name: string;
  model: string;
  quantity: number;
  price: number;
  total: number;
};

export type PricedCart = {
  lines: PricedCartLine[];
  subtotal: number;
  /** The store's flat shipping quote, when it is switched on. */
  shipping: { code: string; title: string; cost: number } | null;
  total: number;
  problems: string[];
};

/** Prices a cart from the catalogue, server-side. */
export async function priceCartRequest(
  items: { productId: number; quantity: number }[],
): Promise<PricedCart> {
  return apiFetch<PricedCart>("/api/cart/price", { method: "POST", body: { items } });
}

export async function placeOrderRequest(
  input: PlaceOrderInput,
  token: string | null,
): Promise<{ orderId: number }> {
  return apiFetch<{ orderId: number }>("/api/orders", { method: "POST", body: input, token });
}
