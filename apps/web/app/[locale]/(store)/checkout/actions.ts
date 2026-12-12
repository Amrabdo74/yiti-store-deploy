"use server";

import { redirect } from "next/navigation";
import { isValid, validateCheckout, type CheckoutFields } from "@yiti/shared";
import { ApiError } from "@/lib/api/client";
import {
  couponPreviewRequest,
  createPaymentSession,
  paymentState,
  placeOrderRequest,
  voucherCheckRequest,
} from "@/lib/api/orders";
import { logFailure } from "@/lib/log";
import { authToken } from "@/lib/session";

export type CheckoutState = {
  error?: string;
  problems?: string[];
  orderId?: number;
  orderToken?: string | null;
};

/**
 * Orders already placed from a given submission id.
 *
 * A shopper who double-taps confirm, or reloads the response, must not get two
 * orders. The form sends one id per render; the second arrival returns the
 * order the first one made instead of placing another.
 */
const placed = new Map<string, { orderId: number; orderToken: string | null; at: number }>();
const PLACED_TTL_MS = 30 * 60 * 1000;

function rememberSubmission(id: string, value: { orderId: number; orderToken: string | null }) {
  const now = Date.now();
  for (const [key, entry] of placed) {
    if (now - entry.at > PLACED_TTL_MS) placed.delete(key);
  }
  placed.set(id, { ...value, at: now });
}

function text(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

/**
 * Places an order.
 *
 * The browser sends product ids and quantities only: the API reads prices,
 * names and stock from the catalogue, so a tampered form cannot set its own
 * price. The write itself stays behind ENABLE_DB_WRITES in the API.
 */
export async function placeOrder(_prev: CheckoutState, formData: FormData): Promise<CheckoutState> {
  const fields: CheckoutFields = {
    name: text(formData, "name"),
    phone: text(formData, "phone"),
    email: text(formData, "email"),
    address: text(formData, "address"),
    city: text(formData, "city"),
    notes: text(formData, "notes"),
    company: text(formData, "company"),
    address2: text(formData, "address2"),
    postcode: text(formData, "postcode"),
    countryId: Number(text(formData, "countryId")) || undefined,
    zoneId: Number(text(formData, "zoneId")) || undefined,
  };

  const errors = validateCheckout(fields);
  if (!isValid(errors)) return { error: Object.values(errors)[0] ?? "راجع بيانات الطلب." };

  let items: { productId: number; quantity: number }[];
  try {
    const parsed: unknown = JSON.parse(text(formData, "items") || "[]");
    if (!Array.isArray(parsed)) return { error: "السلة مش مقروءة. رجّع المنتجات للسلة تاني." };
    items = parsed as { productId: number; quantity: number }[];
  } catch {
    return { error: "السلة مش مقروءة. رجّع المنتجات للسلة تاني." };
  }
  if (items.length === 0) return { error: "السلة فاضية." };

  const token = await authToken();
  const submission = text(formData, "submission");
  if (submission) {
    const seen = placed.get(submission);
    if (seen) return { orderId: seen.orderId, orderToken: seen.orderToken };
  }

  const couponCode = text(formData, "couponCode");
  const voucherCode = text(formData, "voucherCode");
  const paymentCode = text(formData, "paymentCode") === "thawani" ? "thawani" : "cod";

  let orderId: number;
  let orderToken: string | null = null;
  try {
    ({ orderId, orderToken } = await placeOrderRequest(
      {
        items,
        fields,
        paymentCode,
        ...(couponCode ? { couponCode } : {}),
        ...(voucherCode ? { voucherCode } : {}),
      },
      token,
    ));
  } catch (error) {
    if (error instanceof ApiError) {
      if (error.problems && error.problems.length > 0) return { problems: error.problems };
      return { error: error.message };
    }
    logFailure("checkout:place-order", error);
    return { error: "تعذّر تسجيل الطلب. جرّب تاني أو كلّم خدمة العملاء." };
  }

  if (submission) rememberSubmission(submission, { orderId, orderToken });

  // Card payment: the shopper goes straight to the gateway from here. The
  // confirmation screen is only for cash on delivery, because a card order is
  // not finished until it is paid.
  if (paymentCode === "thawani") {
    let payUrl: string | null = null;
    try {
      const session = await createPaymentSession(orderId, orderToken);
      payUrl = session.payUrl;
    } catch (failure) {
      logFailure("checkout:pay-session", failure);
      // The API removes the order and returns the stock when the gateway
      // refuses, so the shopper is left with nothing half-done.
      return { error: "تعذّر بدء الدفع بالبطاقة، ومفيش طلب اتسجل. جرّب تاني." };
    }
    redirect(payUrl);
  }

  // A signed-in shopper lands on the success page, which is also where the cart
  // they just paid for is emptied.
  if (token) redirect(`/checkout/success?order=${orderId}`);
  return { orderId, orderToken };
}

/** Whether the storefront should offer card payment. */
export async function paymentAvailability(): Promise<boolean> {
  try {
    const state = await paymentState();
    return state.thawaniEnabled;
  } catch {
    return false;
  }
}

/** Starts a card payment for the order the shopper just placed. */
export async function payOrder(
  orderId: number,
  orderToken: string | null,
): Promise<{ payUrl?: string; error?: string }> {
  try {
    const session = await createPaymentSession(orderId, orderToken);
    return { payUrl: session.payUrl };
  } catch (error) {
    if (error instanceof ApiError) return { error: error.message };
    logFailure("checkout:pay", error);
    return { error: "تعذّر بدء الدفع. جرّب تاني." };
  }
}

export type CouponPreview =
  | { valid: true; code: string; discount: number; shipping: number; total: number; freeShipping: boolean }
  | { valid: false; reason: string };

/** Checks a coupon against the current cart; the order re-checks it again. */
export async function previewCoupon(code: string, items: string): Promise<CouponPreview> {
  let parsed: { productId: number; quantity: number }[];
  try {
    const raw: unknown = JSON.parse(items || "[]");
    parsed = Array.isArray(raw) ? (raw as { productId: number; quantity: number }[]) : [];
  } catch {
    return { valid: false, reason: "السلة مش مقروءة." };
  }
  if (parsed.length === 0) return { valid: false, reason: "السلة فاضية." };

  try {
    return await couponPreviewRequest(code, parsed, await authToken());
  } catch (error) {
    if (error instanceof ApiError) return { valid: false, reason: error.message };
    logFailure("checkout:coupon", error);
    return { valid: false, reason: "تعذّر التحقق من الكوبون. جرّب تاني." };
  }
}

/** Checks a gift certificate code and says what it is worth, without spending it. */
export async function checkVoucher(code: string) {
  try {
    return await voucherCheckRequest(code);
  } catch (error) {
    if (error instanceof ApiError) return { valid: false as const, reason: error.message };
    logFailure("checkout:voucher", error);
    return { valid: false as const, reason: "تعذّر التحقق من القسيمة. جرّب تاني." };
  }
}
