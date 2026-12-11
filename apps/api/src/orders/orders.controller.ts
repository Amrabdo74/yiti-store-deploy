import { Body, Controller, Get, Param, Post, Query, UseGuards } from "@nestjs/common";
import { z } from "zod";
import { cartItemsSchema, placeOrderSchema } from "@yiti/shared";
import { CurrentCustomer, OptionalSessionGuard, SessionGuard } from "../auth/session.guard";
import { apiError } from "../common/errors";
import { num } from "../common/query";
import { parseWith } from "../common/zod";
import { OrdersService } from "./orders.service";

const priceBodySchema = z.object({ items: cartItemsSchema });

@Controller()
export class OrdersController {
  constructor(private readonly orders: OrdersService) {}

  @Post("cart/price")
  price(@Body() body: unknown) {
    const { items } = parseWith(priceBodySchema, body);
    return this.orders.priceCartFor(items);
  }

  @Post("cart/coupon")
  @UseGuards(OptionalSessionGuard)
  coupon(@Body() body: unknown, @CurrentCustomer() customerId: number | null) {
    const input = parseWith(
      z.object({ code: z.string().trim().min(1).max(20), items: cartItemsSchema }),
      body,
    );
    return this.orders.couponPreview(input.code, input.items, customerId);
  }

  @Post("orders")
  @UseGuards(OptionalSessionGuard)
  place(@Body() body: unknown, @CurrentCustomer() customerId: number | null) {
    const input = parseWith(placeOrderSchema, body);
    return this.orders.placeOrder(input, customerId);
  }

  /** A guest's own order, opened with the token issued when it was placed. */
  @Get("orders/by-token/:token")
  byToken(@Param("token") token: string) {
    if (!token || token.length > 300) throw apiError(404, "not_found", "الطلب مش موجود.");
    return this.orders.getByToken(token);
  }

  @Get("account/orders")
  @UseGuards(SessionGuard)
  list(@CurrentCustomer() customerId: number, @Query() query: Record<string, string>) {
    return this.orders.listForCustomer(customerId, num(query.limit));
  }

  @Get("account/orders/:id")
  @UseGuards(SessionGuard)
  detail(@Param("id") id: string, @CurrentCustomer() customerId: number) {
    const orderId = num(id);
    if (orderId === undefined) throw apiError(404, "not_found", "الطلب مش موجود.");
    return this.orders.getForCustomer(customerId, orderId);
  }
}
