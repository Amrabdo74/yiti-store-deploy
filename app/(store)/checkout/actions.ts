"use server";

import { redirect } from "next/navigation";
import { getSessionCustomerId } from "@/lib/auth/session";
import { validateCheckout, isValid, type CheckoutFields } from "@/lib/checkout";
import { dbWritesEnabled } from "@/lib/flags";
import { logFailure } from "@/lib/log";
import { parseCartRequest, priceCart } from "@/lib/orders";
import { getCustomerProfile } from "@/lib/queries/customers";
import { getDefaultLanguage } from "@/lib/queries/languages";
import { createOrder, getCatalogRows } from "@/lib/queries/orders";
import { siteConfig } from "@/lib/site";

export type CheckoutState = { error?: string; problems?: string[]; orderId?: number };

function text(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

/**
 * Places an order.
 *
 * The browser sends product ids and quantities only: prices, names and stock
 * come from the catalogue here, so a tampered form cannot set its own price.
 * The write itself stays behind ENABLE_DB_WRITES.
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

  let requests;
  try {
    requests = parseCartRequest(JSON.parse(text(formData, "items") || "[]"));
  } catch {
    return { error: "السلة مش مقروءة. رجّع المنتجات للسلة تاني." };
  }
  if (requests.length === 0) return { error: "السلة فاضية." };

  if (!dbWritesEnabled()) {
    return {
      error:
        "حفظ الطلبات متوقف في البيئة دي (ENABLE_DB_WRITES=false). البيانات سليمة، بس الطلب مش هيتسجّل.",
    };
  }

  try {
    const language = await getDefaultLanguage();
    if (!language) return { error: "مفيش لغة مفعّلة في المتجر." };

    const catalog = await getCatalogRows(requests.map((request) => request.productId), {
      languageId: language.id,
    });
    const priced = priceCart(requests, catalog);
    if (priced.problems.length > 0) return { problems: priced.problems };

    const customerId = await getSessionCustomerId();
    const profile = customerId === null ? null : await getCustomerProfile(customerId);
    const [firstname, ...rest] = fields.name.split(/\s+/);
    const lastname = rest.join(" ") || firstname;

    const orderId = await createOrder({
      customerId: profile?.id ?? 0,
      customerGroupId: profile?.customerGroupId ?? 1,
      languageId: language.id,
      currencyCode: siteConfig.currency,
      firstname,
      lastname,
      email: fields.email,
      telephone: fields.phone.replace(/[\s()-]/g, ""),
      address: fields.address,
      city: fields.city,
      notes: fields.notes,
      ip: "",
      userAgent: "",
      lines: priced.lines,
      subtotalFils: priced.subtotalFils,
    });

    if (profile) redirect(`/account/orders/${orderId}`);
    return { orderId };
  } catch (error) {
    // redirect() throws on purpose; let Next handle it.
    if (error instanceof Error && error.message === "NEXT_REDIRECT") throw error;
    logFailure("checkout:place-order", error);
    return { error: "تعذّر تسجيل الطلب. جرّب تاني أو كلّم خدمة العملاء." };
  }
}
