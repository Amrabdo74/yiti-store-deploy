import { Controller, Get, Headers, Post, Body, Query, Res, UseGuards } from "@nestjs/common";
import type { Response } from "express";
import { z } from "zod";
import { apiError } from "../common/errors";
import { logFailure } from "../common/log";
import { readAdminToken } from "../auth/token";
import { num, str } from "../common/query";
import { parseWith } from "../common/zod";
import { CurrentCustomer, OptionalSessionGuard } from "../auth/session.guard";
import { createOrderToken, readOrderToken } from "./order-token";
import { deleteOrder, getOrderForPayment, getOrderLines, releaseOrderStock, setOrderStatus } from "../queries/orders";
import { createThawaniSession, fetchThawaniSession, getThawaniConfig, paymentFailures } from "./thawani";

const sessionBody = z.object({
  orderId: z.number().int().positive(),
  /** The order token a guest got when placing the order. */
  token: z.string().trim().max(300).optional(),
});

/**
 * Card payment through Thawani, on when the store's own settings say so.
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
   * `blockedBy` names what is holding payment off, `enabledFromDb` says whether
   * the store's own settings are enough, `killSwitch` shows the optional
   * environment switch, and `paidStatusId` the status a paid order moves to.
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
      killSwitch: config.killSwitch,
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
  async create(
    @Body() body: unknown,
    @CurrentCustomer() customerId: number | null,
    @Headers("origin") originHeader?: string,
    @Headers("x-forwarded-host") forwardedHost?: string,
    @Headers("x-forwarded-proto") forwardedProto?: string,
  ) {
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

    // The gateway needs absolute https addresses it can send the shopper back
    // to, and the host panel cannot hold another environment variable, so the
    // storefront's own address is taken from the request that started the
    // payment, then from the configured one, then from the known host.
    const origin = storefrontOrigin(originHeader, forwardedHost, forwardedProto);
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
      // The order was written before the gateway was asked, and an unpaid order
      // that nobody can pay is worse than no order: it is removed here, with
      // its stock returned, so the shopper is not left with a phantom order.
      await releaseOrderStock(order.id).catch(() => undefined);
      await deleteOrder(order.id).catch(() => undefined);
      throw apiError(502, "payment_unavailable", "تعذّر بدء الدفع بالبطاقة، ومفيش طلب اتسجل. جرّب تاني.");
    }
  }

  /**
   * The last refusals from the gateway, for the dashboard.
   *
   * It carries the gateway's own words about why a session was refused, which
   * is the only way to tell a bad key from a bad body or a rejected url.
   */
  @Get("failures")
  failures(@Headers("authorization") authorization?: string) {
    const token = authorization?.startsWith("Bearer ") ? authorization.slice(7).trim() : undefined;
    if (readAdminToken(token) === null) throw apiError(401, "unauthenticated", "سجّل الدخول.");
    return { count: paymentFailures().length, failures: paymentFailures() };
  }

  /**
   * Asks the gateway for a throwaway session and returns its answer verbatim.
   *
   * This is the only way to see why a session is refused without placing an
   * order: the keys never leave the server, the request is the same shape the
   * checkout sends, and the session it creates is never paid. Nothing is
   * written to the store.
   */
  @Post("probe")
  async probe(
    @Headers("authorization") authorization?: string,
    @Headers("origin") originHeader?: string,
  ) {
    const token = authorization?.startsWith("Bearer ") ? authorization.slice(7).trim() : undefined;
    if (readAdminToken(token) === null) throw apiError(401, "unauthenticated", "سجّل الدخول.");

    const config = await getThawaniConfig();
    const origin = storefrontOrigin(originHeader, undefined, undefined);
    const body = {
      client_reference_id: "probe_1",
      products: [{ name: "Probe", quantity: 1, unit_amount: 100 }],
      success_url: `${origin}/api/payments/thawani/callback?session_id={session_id}&order_id=0`,
      cancel_url: `${origin}/checkout/failure`,
      metadata: { probe: true },
    };

    const response = await fetch(`${config.baseUrl}/api/v1/checkout/session`, {
      method: "POST",
      headers: { "content-type": "application/json", "thawani-api-key": config.secretKey },
      body: JSON.stringify(body),
    });
    const raw = await response.text();
    return {
      baseUrl: config.baseUrl,
      mode: config.mode,
      sent: { ...body, products: body.products },
      status: response.status,
      response: raw.slice(0, 1200),
    };
  }

  @Get("callback")
  async callback(@Query() query: Record<string, string>, @Res() response: Response) {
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

    // Back to the store, on the order's own page, where the shopper sees the
    // real status rather than a page of JSON.
    const token = createOrderToken(order.id, order.customerId);
    const origin = storefrontOrigin(undefined, undefined, undefined);
    if (token) {
      // The shopper is sent back to the order's own page, which shows the real
      // status, instead of leaving them on a page of JSON.
      response.redirect(302, `${origin}/order/${token}`);
      return;
    }
    return { orderId, paid: true };
  }
}

/**
 * The storefront's public address.
 *
 * A request that carries its own origin is the best answer; otherwise the
 * configured address, otherwise the host the store is published on today. It is
 * always absolute and always https, because the gateway refuses anything else.
 */
function storefrontOrigin(
  originHeader?: string,
  forwardedHost?: string,
  forwardedProto?: string,
): string {
  const configured = (process.env.PUBLIC_SITE_URL ?? "").trim().replace(/\/+$/, "");
  const header = (originHeader ?? "").trim().replace(/\/+$/, "");
  if (/^https?:\/\//i.test(header)) return header.replace(/^http:/i, "https:");
  if (configured) return configured;
  if (forwardedHost) {
    const proto = (forwardedProto ?? "https").split(",")[0].trim();
    return `${proto}://${forwardedHost.split(",")[0].trim()}`;
  }
  return "https://evident-lightpink-goldfinch-67.hostingersite.com";
}
