"use server";

import { redirect } from "next/navigation";
import { isValid, validateCheckout, type CheckoutFields } from "@yiti/shared";
import { ApiError } from "@/lib/api/client";
import { placeOrderRequest } from "@/lib/api/orders";
import { logFailure } from "@/lib/log";
import { authToken } from "@/lib/session";

export type CheckoutState = { error?: string; problems?: string[]; orderId?: number };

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

  let orderId: number;
  try {
    ({ orderId } = await placeOrderRequest({ items, fields }, token));
  } catch (error) {
    if (error instanceof ApiError) {
      if (error.problems && error.problems.length > 0) return { problems: error.problems };
      return { error: error.message };
    }
    logFailure("checkout:place-order", error);
    return { error: "تعذّر تسجيل الطلب. جرّب تاني أو كلّم خدمة العملاء." };
  }

  if (token) redirect(`/account/orders/${orderId}`);
  return { orderId };
}
