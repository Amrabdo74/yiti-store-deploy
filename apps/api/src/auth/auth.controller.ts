import { Body, Controller, Get, Post, UseGuards } from "@nestjs/common";
import { signInSchema, signUpSchema } from "@yiti/shared";
import { z } from "zod";
import { parseWith } from "../common/zod";
import { AuthService } from "./auth.service";
import { CurrentCustomer, SessionGuard } from "./session.guard";

@Controller("auth")
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post("sign-in")
  signIn(@Body() body: unknown) {
    return this.auth.signIn(parseWith(signInSchema, body));
  }

  @Post("sign-up")
  signUp(@Body() body: unknown) {
    return this.auth.signUp(parseWith(signUpSchema, body));
  }

  @Post("otp/request")
  requestOtp(@Body() body: unknown) {
    // The previous token lets the API hold the sixty seconds itself instead of
    // trusting the countdown in the browser.
    const { phone, previousToken } = parseWith(
      z.object({
        phone: z.string().trim().min(8).max(32),
        previousToken: z.string().min(10).max(2000).optional(),
      }),
      body,
    );
    return this.auth.requestOtp(phone, previousToken);
  }

  @Post("otp/verify")
  verifyOtp(@Body() body: unknown) {
    const { token, code } = parseWith(
      z.object({ token: z.string().min(10).max(2000), code: z.string().trim().min(4).max(10) }),
      body,
    );
    return this.auth.verifyOtpAndSignIn(token, code);
  }

  @Post("reset/request")
  requestReset(@Body() body: unknown) {
    const { email } = parseWith(
      z.object({ email: z.string().trim().min(3).max(96) }),
      body,
    );
    return this.auth.requestReset(email);
  }

  @Post("reset/confirm")
  confirmReset(@Body() body: unknown) {
    const { token, password } = parseWith(
      z.object({ token: z.string().min(10).max(4000), password: z.string().min(6).max(200) }),
      body,
    );
    return this.auth.confirmReset(token, password);
  }

  @Get("me")
  @UseGuards(SessionGuard)
  me(@CurrentCustomer() customerId: number) {
    return this.auth.me(customerId);
  }
}
