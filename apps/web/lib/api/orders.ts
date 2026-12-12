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
): Promise<{ orderId: number; orderToken: string | null }> {
  return apiFetch<{ orderId: number; orderToken: string | null }>("/api/orders", {
    method: "POST",
    body: input,
    token,
  });
}

export type PaymentState = {
  thawaniEnabled: boolean;
  /** The store's own settings on their own, before the optional kill switch. */
  enabledFromDb?: boolean;
  configured: boolean;
  hasSecretKey: boolean;
  hasPublishableKey: boolean;
  /** Why payment is off, when it is: status_off | no_secret_key | no_publishable_key | env_switch_off. */
  blockedBy?: string[];
  /** The optional environment kill switch (THAWANI_DISABLED) and what it says. */
  killSwitch?: { name: string; state: "unset" | "true" | "false" | "other" };
  mode?: "uat" | "live";
  paidStatusId?: number | null;
};

/** Whether card payment is switched on, so the storefront only offers it then. */
export async function paymentState(): Promise<PaymentState> {
  return apiFetch<PaymentState>("/api/payments/thawani/state");
}

/** Starts a card payment for an order the caller holds the token for. */
export async function createPaymentSession(
  orderId: number,
  orderToken: string | null,
): Promise<{ orderId: number; payUrl: string }> {
  return apiFetch<{ orderId: number; payUrl: string }>("/api/payments/thawani/session", {
    method: "POST",
    body: { orderId, ...(orderToken ? { token: orderToken } : {}) },
  });
}

/** Checks a coupon against a cart without placing anything. */
export async function couponPreviewRequest(
  code: string,
  items: { productId: number; quantity: number }[],
  token?: string | null,
) {
  return apiFetch<
    | { valid: true; code: string; discount: number; shipping: number; total: number; freeShipping: boolean }
    | { valid: false; reason: string }
  >("/api/cart/coupon", { method: "POST", body: { code, items }, token });
}

/** One order, opened by the token issued when it was placed. */
export async function orderByTokenRequest<T>(token: string): Promise<T> {
  return apiFetch<T>(`/api/orders/by-token/${encodeURIComponent(token)}`);
}

/** Checks a gift certificate code without spending it. */
export async function voucherCheckRequest(code: string) {
  return apiFetch<
    | { valid: true; code: string; amount: number; toName: string; message: string }
    | { valid: false; reason: string }
  >("/api/cart/voucher", { method: "POST", body: { code } });
}
