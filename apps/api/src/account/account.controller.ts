import { Body, Controller, Get, Param, Post, UseGuards } from "@nestjs/common";
import { apiError } from "../common/errors";
import { num } from "../common/query";
import { CurrentCustomer, SessionGuard } from "../auth/session.guard";
import { AccountService } from "./account.service";

@Controller()
export class AccountController {
  constructor(private readonly account: AccountService) {}

  @Get("account/addresses")
  @UseGuards(SessionGuard)
  list(@CurrentCustomer() customerId: number) {
    return this.account.addresses(customerId);
  }

  @Post("account/addresses")
  @UseGuards(SessionGuard)
  add(@CurrentCustomer() customerId: number, @Body() body: unknown) {
    return this.account.add(customerId, body);
  }

  @Post("account/addresses/:id/delete")
  @UseGuards(SessionGuard)
  remove(@CurrentCustomer() customerId: number, @Param("id") id: string) {
    const addressId = num(id);
    if (addressId === undefined) throw apiError(404, "not_found", "العنوان مش موجود.");
    return this.account.remove(customerId, addressId);
  }

  /** The customer's own details, for the account screen. */
  @Get("account/profile")
  @UseGuards(SessionGuard)
  profile(@CurrentCustomer() customerId: number) {
    return this.account.profile(customerId);
  }

  @Post("account/profile")
  @UseGuards(SessionGuard)
  saveProfile(@CurrentCustomer() customerId: number, @Body() body: unknown) {
    return this.account.saveProfile(customerId, body);
  }

  @Post("account/password")
  @UseGuards(SessionGuard)
  savePassword(@CurrentCustomer() customerId: number, @Body() body: unknown) {
    return this.account.savePassword(customerId, body);
  }

  /** Downloads, reward points and transactions: read only, and only this customer's. */
  @Get("account/history")
  @UseGuards(SessionGuard)
  history(@CurrentCustomer() customerId: number) {
    return this.account.history(customerId);
  }

  @Get("countries")
  countries() {
    return this.account.countries();
  }
}
