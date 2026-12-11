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

  @Get("return-reasons")
  reasons() {
    return this.returns.reasons();
  }
}
