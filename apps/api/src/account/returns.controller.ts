import { Body, Controller, Get, Post, Query, UseGuards } from "@nestjs/common";
import { str } from "../common/query";
import { CurrentCustomer, SessionGuard } from "../auth/session.guard";
import { ReturnsService } from "./returns.service";

@Controller()
export class ReturnsController {
  constructor(private readonly returns: ReturnsService) {}

  @Get("account/returns")
  @UseGuards(SessionGuard)
  list(@CurrentCustomer() customerId: number, @Query() query: Record<string, string>) {
    return this.returns.list(customerId, str(query.lang));
  }

  @Post("account/returns")
  @UseGuards(SessionGuard)
  create(@CurrentCustomer() customerId: number, @Body() body: unknown) {
    return this.returns.create(customerId, body);
  }

  /** A guest's order lines, opened with the order number and its email. */
  @Post("returns/order")
  guestLines(@Body() body: unknown) {
    const raw = (body ?? {}) as { orderId?: unknown; email?: unknown };
    const orderId = Number(raw.orderId ?? 0);
    if (!Number.isInteger(orderId) || orderId <= 0) return { lines: [] };
    return this.returns.guestLines(orderId, String(raw.email ?? ""));
  }

  /** A return asked for without an account. */
  @Post("returns/request")
  createGuest(@Body() body: unknown) {
    return this.returns.createGuest(body);
  }

  @Get("return-reasons")
  reasons(@Query() query: Record<string, string>) {
    return this.returns.reasons(str(query.lang));
  }
}
