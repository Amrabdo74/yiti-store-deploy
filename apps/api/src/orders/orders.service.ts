import { Injectable } from "@nestjs/common";
import type { OrderDetail, OrderSummary, PlaceOrderInput } from "@yiti/shared";
import { STORE_CURRENCY, isValid, toRials, validateCheckout } from "@yiti/shared";
import { LanguageService } from "../catalog/language.service";
import { apiError } from "../common/errors";
import { dbWritesEnabled } from "../common/flags";
import { logFailure } from "../common/log";
import { getCustomerProfile, getOrderForCustomer, listOrdersForCustomer } from "../queries/customers";
import { OutOfStockError, createOrder, getCatalogRows } from "../queries/orders";
import { parseCartRequest, priceCart, type PricedOrder } from "./pricing";

export type PricedCart = {
  lines: { productId: number; name: string; model: string; quantity: number; price: number; total: number }[];
  subtotal: number;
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

  async priceCartFor(items: unknown): Promise<PricedCart> {
    const requests = parseCartRequest(items);
    const priced = await this.price(requests);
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
      problems: priced.problems,
    };
  }

  async placeOrder(input: PlaceOrderInput, customerId: number | null): Promise<{ orderId: number }> {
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

      const profile = customerId === null ? null : await getCustomerProfile(customerId);
      const [firstname, ...rest] = input.fields.name.split(/\s+/);
      const lastname = rest.join(" ") || firstname;

      const orderId = await createOrder({
        customerId: profile?.id ?? 0,
        customerGroupId: profile?.customerGroupId ?? 1,
        languageId: language.id,
        currencyCode: STORE_CURRENCY,
        firstname,
        lastname,
        email: input.fields.email,
        telephone: input.fields.phone.replace(/[\s()-]/g, ""),
        address: input.fields.address,
        city: input.fields.city,
        notes: input.fields.notes,
        ip: "",
        userAgent: "",
        lines: priced.lines,
        subtotalFils: priced.subtotalFils,
      });

      return { orderId };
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

  async listForCustomer(customerId: number, limit?: number): Promise<OrderSummary[]> {
    const language = await this.language.resolve();
    return listOrdersForCustomer(customerId, { languageId: language.id, limit });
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
