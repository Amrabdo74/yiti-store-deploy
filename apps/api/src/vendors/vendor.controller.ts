import { Body, Controller, Get, Post, Query, UseGuards } from "@nestjs/common";
import { num, str } from "../common/query";
import { LanguageService } from "../catalog/language.service";
import { listSellerProducts } from "../queries/vendors";
import { CurrentSeller, VendorGuard } from "./vendor.guard";
import { VendorAuthService } from "./vendor-auth.service";

/**
 * The seller side of the API.
 *
 * The web holds the seller cookie and forwards its token as a bearer header,
 * the same way the admin panel does. Everything here reads the seller's own
 * rows only: the id comes from the token, never from the request body.
 */
@Controller("seller")
export class VendorController {
  constructor(
    private readonly auth: VendorAuthService,
    private readonly language: LanguageService,
  ) {}

  @Post("auth/login")
  login(@Body() body: unknown) {
    return this.auth.login(body);
  }

  @Post("auth/otp/request")
  requestOtp(@Body() body: unknown) {
    return this.auth.requestOtp(body);
  }

  @Post("auth/otp/verify")
  verifyOtp(@Body() body: unknown) {
    return this.auth.verifyOtp(body);
  }

  @Get("products")
  @UseGuards(VendorGuard)
  async products(@CurrentSeller() sellerId: number, @Query() query: Record<string, string>) {
    const resolved = await this.language.resolve(num(query.languageId), str(query.lang));
    return listSellerProducts(sellerId, {
      languageId: resolved.id,
      q: str(query.q),
      page: num(query.page),
      perPage: num(query.perPage),
    });
  }

  @Get("me")
  @UseGuards(VendorGuard)
  me(@CurrentSeller() sellerId: number) {
    return this.auth.me(sellerId);
  }
}
