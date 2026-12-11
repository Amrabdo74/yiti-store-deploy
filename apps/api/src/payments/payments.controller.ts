import { Controller, Get, Post, Body, Query, UseGuards } from "@nestjs/common";
import { z } from "zod";
import { apiError } from "../common/errors";
import { logFailure } from "../common/log";
import { num, str } from "../common/query";
import { parseWith } from "../common/zod";
import { CurrentCustomer, OptionalSessionGuard } from "../auth/session.guard";
import { readOrderToken } from "./order-token";
import { getOrderForPayment, getOrderLines, releaseOrderStock, setOrderStatus } from "../queries/orders";
import { createThawaniSession, fetchThawaniSession, getThawaniConfig } from "./thawani";

const sessionBody = z.object({
  orderId: z.number().int().positive(),
  /** The order token a guest got when placing the order. */
  token: z.string().trim().max(300).optional(),
});

/**
 * Card payment through Thawani, behind THAWANI_ENABLED.
 *
 * The order total is read from the database, never from the request, and a
 * payment is only accepted after the session is read back from Thawani and its
 * amount matches the order.
 */
@Controller("payments/thawani")
export class PaymentsController {
  private disabled() {
    return apiError(503, "payments_disabled", "الدفع بالبطاقة غير مفعّل في البيئة دي.");
  }

  /**
   * Whether card payment is available, for the storefront to offer it, and
   * whether the store's own settings carry the keys. Presence only: no key
   * value is ever returned.
   *
   * `envFlag` says whether the switch variable reached this process at all
   * ("unset" / "true" / "other"), and `paidStatusId` the status a paid order
   * moves to. Both are there so a host panel that drops or mistypes a variable
   * can be diagnosed from outside without reading the server's environment.
   */
  @Get("state")
  async state() {
    const config = await getThawaniConfig();
    return {
      thawaniEnabled: config.enabled,
      /** The database on its own, before the optional environment kill switch. */
      enabledFromDb: config.enabledFromDb,
      configured: config.configured,
      hasSecretKey: config.hasSecretKey,
      hasPublishableKey: config.hasPublishableKey,
      blockedBy: config.blockedBy,
      envFlag: config.envFlag,
      mode: config.mode,
      paidStatusId: config.paidStatusId,
    };
  }

  /**
   * Starts a payment session for an order.
   *
   * The order id alone is not proof of anything: it is a small number anyone
   * could guess. The caller must hold the session of the customer the order
   * belongs to, and an order that belongs to no account cannot be paid this
   * way, because nothing would prove the payer owns it.
   */
  @Post("session")
  @UseGuards(OptionalSessionGuard)
  async create(@Body() body: unknown, @CurrentCustomer() customerId: number | null) {
    // Ownership is settled before anything else, so the answer never depends on
    // whether payments happen to be switched on.
    const { orderId, token } = parseWith(sessionBody, body);
    const order = await getOrderForPayment(orderId);

    // Two ways to prove the order is yours: the session of the customer it
    // belongs to, or the signed token issued when the order was placed (which
    // is how a guest pays). Anything else gets the same answer as a missing
    // order, so the endpoint cannot be used to discover other people's orders.
    const owns = customerId !== null && order?.customerId === customerId;
    const tokenPayload = owns ? null : readOrderToken(token);
    const tokenOwns = order !== null && tokenPayload !== null && tokenPayload.orderId === order.id;
    if (!order || (!owns && !tokenOwns)) {
      throw apiError(404, "not_found", "الطلب مش موجود.");
    }

    const config = await getThawaniConfig();
    if (!config.enabled || config.secretKey === "") throw this.disabled();

    const origin = process.env.PUBLIC_SITE_URL?.replace(/\/$/, "") ?? "";
    const lines = await getOrderLines(order.id);
    try {
      const session = await createThawaniSession(
        config,
        { id: order.id, total: order.total, customerName: order.customerName, lines },
        {
          // Thawani substitutes only the session id, so the order travels in
          // the url we hand it — the callback refuses to guess which order paid.
          success: `${origin}/api/payments/thawani/callback?session_id={session_id}&order_id=${order.id}`,
          cancel: `${origin}/checkout/failure`,
        },
      );
      return { orderId: order.id, payUrl: session.payUrl };
    } catch (error) {
      logFailure("thawani:session", error);
      throw apiError(502, "payment_unavailable", "تعذّر بدء الدفع. جرّب تاني.");
    }
  }

  @Get("callback")
  async callback(@Query() query: Record<string, string>) {
    const config = await getThawaniConfig();
    if (!config.enabled || config.secretKey === "") throw this.disabled();

    const sessionId = str(query.session_id);
    if (!sessionId) throw apiError(400, "missing_session", "الجلسة مش موجودة.");

    const session = await fetchThawaniSession(config, sessionId);
    if (!session) throw apiError(502, "payment_unavailable", "تعذّر التحقق من الدفع.");

    const orderId = num(str(query.order_id) ?? "") ?? null;
    if (orderId === null) {
      // Without our own order id the payment cannot be attributed: refuse
      // rather than guess which order was paid.
      throw apiError(400, "missing_order", "رقم الطلب مش موجود.");
    }

    const order = await getOrderForPayment(orderId);
    if (!order) throw apiError(404, "not_found", "الطلب مش موجود.");

    const expectedBaisa = Math.round(order.total * 1000);
    if (session.paymentStatus !== "paid" || Math.abs(session.totalBaisa - expectedBaisa) > 1) {
      throw apiError(409, "payment_mismatch", "الدفع مش مطابق للطلب.", [
        `الحالة: ${session.paymentStatus}`,
        `المبلغ: ${session.totalBaisa} بيسة`,
      ]);
    }

    if (config.paidStatusId === null) {
      throw apiError(503, "status_missing", "حالة الطلب بعد الدفع غير مضبوطة في إعدادات المتجر.");
    }

    await setOrderStatus(orderId, config.paidStatusId, `Payment made with Thawani, session ${sessionId}`, false);
    return { orderId, paid: true };
  }
}
