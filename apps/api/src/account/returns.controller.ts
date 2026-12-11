import { Body, Controller, Get, Post, UseGuards } from "@nestjs/common";
import { CurrentCustomer, SessionGuard } from "../auth/session.guard";
import { ReturnsService } from "./returns.service";

@Controller()
export class ReturnsController {
  constructor(private readonly returns: ReturnsService) {}

  @Get("account/returns")
  @UseGuards(SessionGuard)
  list(@CurrentCustomer() customerId: number) {
    return this.returns.list(customerId);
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
