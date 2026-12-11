import { Body, Controller, Get, Post, UseGuards } from "@nestjs/common";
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
  constructor(private readonly auth: VendorAuthService) {}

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

  @Get("me")
  @UseGuards(VendorGuard)
  me(@CurrentSeller() sellerId: number) {
    return this.auth.me(sellerId);
  }
}
