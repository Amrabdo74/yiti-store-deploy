import { Body, Controller, Get, Post, UseGuards } from "@nestjs/common";
import { signInSchema, signUpSchema } from "@yiti/shared";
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

  @Get("me")
  @UseGuards(SessionGuard)
  me(@CurrentCustomer() customerId: number) {
    return this.auth.me(customerId);
  }
}
