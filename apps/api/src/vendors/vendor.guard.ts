import { CanActivate, createParamDecorator, ExecutionContext, Injectable } from "@nestjs/common";
import type { Request } from "express";
import { apiError } from "../common/errors";
import { readVendorToken } from "../auth/token";

type AuthedRequest = Request & { sellerId?: number };

function sellerIdFrom(request: AuthedRequest): number | null {
  const header = request.headers.authorization ?? "";
  const token = header.startsWith("Bearer ") ? header.slice("Bearer ".length).trim() : undefined;
  return readVendorToken(token);
}

/** Every seller route reads the seller token the web forwards. */
@Injectable()
export class VendorGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<AuthedRequest>();
    const sellerId = sellerIdFrom(request);
    if (sellerId === null) {
      throw apiError(401, "unauthenticated", "سجّل الدخول بحساب البائع الأول.");
    }
    request.sellerId = sellerId;
    return true;
  }
}

export const CurrentSeller = createParamDecorator(
  (_data: unknown, context: ExecutionContext): number | null => {
    const request = context.switchToHttp().getRequest<AuthedRequest>();
    return request.sellerId ?? null;
  },
);
