import { Injectable } from "@nestjs/common";
import type { OrderDetail, OrderSummary, PlaceOrderInput } from "@yiti/shared";
import { STORE_CURRENCY, isValid, toRials, validateCheckout } from "@yiti/shared";
import { LanguageService } from "../catalog/language.service";
import type { NewOrder } from "../queries/orders";
import { checkVoucher, voucherRecord, voucherThemes } from "./vouchers";
import { apiError } from "../common/errors";
import { dbWritesEnabled } from "../common/flags";
import { logFailure } from "../common/log";
import {
  alertRecipients,
  mailState,
  sendMailInBackground,
  storeDisplayName,
  storeWebUrl,
} from "../common/mail";
import { newOrderAlertEmail, orderConfirmationEmail, type MailLocale } from "../common/mail-templates";
import { getCustomerProfile, getOrderForCustomer, listOrdersForCustomer } from "../queries/customers";
import { getFlatShippingQuote } from "../queries/settings";
import {
  couponUses,
  findCouponByCode,
  productCategoryMap,
  recordCouponUse,
  type CouponRecord,
} from "../queries/coupons";
import { applyCoupon } from "./coupon";
import { OutOfStockError, createOrder, getCatalogRows } from "../queries/orders";
import { createOrderToken, readOrderToken } from "../payments/order-token";
import { getThawaniConfig } from "../payments/thawani";
import { parseCartRequest, priceCart, type PricedOrder } from "./pricing";

export type PricedCart = {
  lines: { productId: number; name: string; model: string; quantity: number; price: number; total: number }[];
  subtotal: number;
  shipping: { code: string; title: string; cost: number } | null;
  total: number;
  problems: string[];
};

/**
 * Cart pricing and orders.
 *
 * Prices never come from the browser: the client sends product ids and
 * quantities, the catalogue is read here and this module prices the order from
 * those rows. Anything missing or unpriced is reported, not guessed.
 */
@Injectable()
export class OrdersService {
  constructor(private readonly language: LanguageService) {}

  /** The certificate styles the store sells, in the language being read. */
  async voucherThemes(lang?: string) {
    const language = await this.language.resolve(undefined, lang);
    return voucherThemes([language.id]);
  }

  /** Whether a certificate code can be spent; the answer says why when it cannot. */
  checkVoucher(code: string) {
    return checkVoucher(code);
  }

  async priceCartFor(items: unknown): Promise<PricedCart> {
    const requests = parseCartRequest(items);
    const priced = await this.price(requests);
    const language = await this.language.resolve();
    const shipping = await getFlatShippingQuote(language.id);
    const shippingFils = shipping.enabled ? Math.round(shipping.cost * 1000) : 0;
    return {
      lines: priced.lines.map((line) => ({
        productId: line.productId,
        name: line.name,
        model: line.model,
        quantity: line.quantity,
        price: toRials(line.priceFils),
        total: toRials(line.totalFils),
      })),
      subtotal: toRials(priced.subtotalFils),
      shipping: shipping.enabled
        ? { code: shipping.code, title: shipping.title, cost: toRials(shippingFils) }
        : null,
      total: toRials(priced.subtotalFils + shippingFils),
      problems: priced.problems,
    };
  }

  /**
   * Checks a coupon against the current cart and returns what it would take off.
   *
   * The discount is computed here from the catalogue prices, never from
   * anything the browser sends, and the same call runs again when the order is
   * placed so a stale preview cannot be spent.
   */
  async couponPreview(code: string, items: unknown, customerId: number | null) {
    const requests = parseCartRequest(items);
    const priced = await this.price(requests);
    const language = await this.language.resolve();
    const shipping = await getFlatShippingQuote(language.id);
    const shippingFils = shipping.enabled ? Math.round(shipping.cost * 1000) : 0;

    const resolved = await this.resolveCoupon(code, priced, shippingFils, customerId);
    if (!resolved.ok) return { valid: false, reason: resolved.reason };

    return {
      valid: true,
      code: resolved.coupon.code,
      discount: toRials(resolved.discountFils),
      freeShipping: resolved.freeShipping,
      shipping: toRials(resolved.shippingFils),
      subtotal: toRials(priced.subtotalFils),
      total: toRials(priced.subtotalFils - resolved.discountFils + resolved.shippingFils),
    };
  }

  /**
   * Reads the certificate and works out what it takes off this order: its own
   * value, but never more than the order still owes.
   */
  private async resolveVoucher(
    code: string,
    owedFils: number,
  ): Promise<{ ok: true; voucher: NonNullable<NewOrder["voucher"]> } | { ok: false; reason: string }> {
    const record = await voucherRecord(code);
    if (!record.ok) return { ok: false, reason: record.reason };
    if (owedFils <= 0) return { ok: false, reason: "مفيش مبلغ تتخصم منه القسيمة." };

    return {
      ok: true,
      voucher: { ...record.voucher, amountFils: Math.min(record.voucher.amountFils, owedFils) },
    };
  }

  /** Reads the coupon, applies the rules to this cart, and returns the result. */
  private async resolveCoupon(
    code: string,
    priced: PricedOrder,
    shippingFils: number,
    customerId: number | null,
  ): Promise<
    | { ok: true; coupon: CouponRecord; discountFils: number; freeShipping: boolean; shippingFils: number }
    | { ok: false; reason: string }
  > {
    const coupon = await findCouponByCode(code);
    if (!coupon) return { ok: false, reason: "الكوبون مش موجود." };

    const [uses, categoryMap] = await Promise.all([
      couponUses(coupon.id, customerId),
      productCategoryMap(priced.lines.map((line) => line.productId)),
    ]);

    const result = applyCoupon(coupon, {
      lines: priced.lines.map((line) => ({
        productId: line.productId,
        categoryIds: categoryMap.get(line.productId) ?? [],
        totalFils: line.totalFils,
      })),
      subtotalFils: priced.subtotalFils,
      shippingFils,
      customerId,
      usesSoFar: uses,
    });

    if (!result.ok) return result;
    return {
      ok: true,
      coupon,
      discountFils: result.discountFils,
      freeShipping: result.freeShipping,
      shippingFils: result.shippingFils,
    };
  }

  async placeOrder(
    input: PlaceOrderInput & { couponCode?: string },
    customerId: number | null,
  ): Promise<{ orderId: number; orderToken: string | null }> {
    const errors = validateCheckout(input.fields);
    if (!isValid(errors)) {
      throw apiError(400, "invalid_fields", Object.values(errors)[0] ?? "راجع بيانات الطلب.");
    }

    const requests = parseCartRequest(input.items);
    if (requests.length === 0) throw apiError(400, "empty_cart", "السلة فاضية.");

    if (!dbWritesEnabled()) {
      throw apiError(
        403,
        "writes_disabled",
        "حفظ الطلبات متوقف في البيئة دي (ENABLE_DB_WRITES=false). البيانات سليمة، بس الطلب مش هيتسجّل.",
      );
    }

    try {
      const language = await this.language.resolve();
      const priced = await this.price(requests);
      if (priced.problems.length > 0) {
        throw apiError(409, "cart_problems", "السلة فيها مشاكل.", priced.problems);
      }

      const shipping = await getFlatShippingQuote(language.id);
      let shippingFils = shipping.enabled ? Math.round(shipping.cost * 1000) : 0;
      const profile = customerId === null ? null : await getCustomerProfile(customerId);

      // The coupon is checked again here, against the same catalogue prices, so
      // a preview from an earlier cart cannot be spent.
      let discountFils = 0;
      let couponId: number | null = null;
      if (input.couponCode && input.couponCode.trim() !== "") {
        const resolved = await this.resolveCoupon(input.couponCode, priced, shippingFils, profile?.id ?? null);
        if (!resolved.ok) throw apiError(400, "invalid_coupon", resolved.reason);
        discountFils = resolved.discountFils;
        shippingFils = resolved.shippingFils;
        couponId = resolved.coupon.id;
      }
      // A gift certificate is checked against the same cart, and what it takes off
      // is capped at what is still owed after the coupon.
      const voucher =
        input.voucherCode && input.voucherCode.trim() !== ""
          ? await this.resolveVoucher(input.voucherCode, priced.subtotalFils - discountFils + shippingFils)
          : null;
      if (voucher && !voucher.ok) throw apiError(400, "invalid_voucher", voucher.reason);

      const [firstname, ...rest] = input.fields.name.split(/\s+/);
      const lastname = rest.join(" ") || firstname;

      // The shopper's choice is written on the order; card payment is only
      // offered when the store has it switched on, and anything else is cash
      // on delivery.
      const wantsCard = input.paymentCode === "thawani" && (await getThawaniConfig()).enabled;
      const payment = wantsCard
        ? { paymentCode: "thawani", paymentMethod: "الدفع أونلاين بالبطاقة (ثواني)" }
        : { paymentCode: "cod", paymentMethod: "الدفع عند الاستلام" };

      const orderId = await createOrder({
        ...payment,
        customerId: profile?.id ?? 0,
        customerGroupId: profile?.customerGroupId ?? 1,
        languageId: language.id,
        currencyCode: STORE_CURRENCY,
        firstname,
        lastname,
        email: input.fields.email,
        telephone: input.fields.phone.replace(/[\s()-]/g, ""),
        address: input.fields.address,
        company: input.fields.company ?? "",
        address2: input.fields.address2 ?? "",
        postcode: input.fields.postcode ?? "",
        countryId: input.fields.countryId,
        zoneId: input.fields.zoneId,
        city: input.fields.city,
        ...(voucher?.ok ? { voucher: voucher.voucher } : {}),
        notes: input.fields.notes,
        ip: "",
        userAgent: "",
        lines: priced.lines,
        subtotalFils: priced.subtotalFils,
        discountFils,
        shippingFils,
        shippingTitle: shipping.title,
        shippingCode: shipping.code,
      });

      if (couponId !== null) {
        await recordCouponUse({
          couponId,
          orderId,
          customerId: profile?.id ?? 0,
          amount: discountFils / 1000,
        });
      }

      // The token is what lets a guest pay for the order they just placed: the
      // order id alone is guessable and proves nothing.
      const orderToken = createOrderToken(orderId, profile?.id ?? 0);

      // The order is written; the mail goes out behind it and can never undo it.
      await this.mailOrder(orderId, profile?.id ?? 0, language.code ?? "ar", orderToken);

      return { orderId, orderToken };
    } catch (error) {
      if (error instanceof OutOfStockError) {
        throw apiError(
          409,
          "out_of_stock",
          "الكمية المطلوبة مش متوفرة حاليًا. عدّل السلة وجرّب تاني.",
          [`المنتج ${error.productId}: المتاح ${error.available} فقط.`],
        );
      }
      if (error instanceof Error && "getStatus" in error) throw error;
      logFailure("orders:place-order", error);
      throw apiError(502, "store_unavailable", "تعذّر تسجيل الطلب. جرّب تاني أو كلّم خدمة العملاء.");
    }
  }

  /**
   * The customer's copy and the store's copy of one order.
   *
   * Sent in the background: a mailbox that refuses the message must not turn a
   * placed order into an error the shopper sees.
   */
  private async mailOrder(
    orderId: number,
    customerId: number,
    languageCode: string,
    orderToken: string | null,
  ): Promise<void> {
    try {
      const state = await mailState();
      if (!state.configured) return;

      const order = await getOrderForCustomer(customerId, orderId, {
        languageId: (await this.language.resolve()).id,
      });
      if (!order) return;

      const locale: MailLocale = languageCode.toLowerCase().startsWith("en") ? "en" : "ar";
      const storeName = await storeDisplayName();
      const web = storeWebUrl();
      const link =
        customerId > 0
          ? `${web}/account/orders/${orderId}`
          : orderToken
            ? `${web}/order?token=${encodeURIComponent(orderToken)}`
            : `${web}`;

      const logoUrl = `${web}/yiti-logo.png`;
      const customerMail = orderConfirmationEmail({ order, locale, storeName, logoUrl, link });
      if (order.email) {
        sendMailInBackground({ to: order.email, ...customerMail, about: "order-confirmation" });
      }

      const recipients = await alertRecipients();
      if (recipients.length > 0) {
        const alert = newOrderAlertEmail({
          order,
          locale,
          storeName,
          logoUrl,
          link: `${web}/admin/orders/${orderId}`,
        });
        sendMailInBackground({ to: recipients.join(", "), ...alert, about: "new-order-alert" });
      }
    } catch (error) {
      logFailure("orders:mail", error);
    }
  }

  async listForCustomer(customerId: number, limit?: number): Promise<OrderSummary[]> {
    const language = await this.language.resolve();
    return listOrdersForCustomer(customerId, { languageId: language.id, limit });
  }

  /**
   * One order, read with the token issued when it was placed.
   *
   * A guest has no session, so this is how they get back to their own order:
   * the token names the order and the customer it belongs to, and anything else
   * is answered as a missing order.
   */
  async getByToken(token: string): Promise<OrderDetail> {
    const payload = readOrderToken(token);
    if (!payload) throw apiError(404, "not_found", "الطلب مش موجود.");
    const language = await this.language.resolve();
    const order = await getOrderForCustomer(payload.customerId, payload.orderId, {
      languageId: language.id,
    });
    if (!order) throw apiError(404, "not_found", "الطلب مش موجود.");
    return order;
  }

  async getForCustomer(customerId: number, orderId: number): Promise<OrderDetail> {
    const language = await this.language.resolve();
    const order = await getOrderForCustomer(customerId, orderId, { languageId: language.id });
    if (!order) throw apiError(404, "not_found", "الطلب مش موجود.");
    return order;
  }

  /** Catalogue rows read here, then priced from those rows only. */
  private async price(requests: { productId: number; quantity: number }[]): Promise<PricedOrder> {
    const language = await this.language.resolve();
    const catalog = await getCatalogRows(
      requests.map((request) => request.productId),
      { languageId: language.id },
    );
    return priceCart(requests, catalog);
  }
}
