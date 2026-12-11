import {
  CanActivate,
  createParamDecorator,
  ExecutionContext,
  Injectable,
} from "@nestjs/common";
import type { Request } from "express";
import { apiError } from "../common/errors";
import { readSessionToken } from "./token";

type AuthedRequest = Request & { customerId?: number };

/** Reads the bearer token the web forwards and attaches the customer id. */
function customerIdFrom(request: AuthedRequest): number | null {
  const header = request.headers.authorization ?? "";
  const token = header.startsWith("Bearer ") ? header.slice("Bearer ".length).trim() : undefined;
  return readSessionToken(token);
}

@Injectable()
export class SessionGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<AuthedRequest>();
    const customerId = customerIdFrom(request);
    if (customerId === null) {
      throw apiError(401, "unauthenticated", "سجّل الدخول الأول.");
    }
    request.customerId = customerId;
    return true;
  }
}

/** For endpoints a signed-out visitor may also use (placing an order). */
@Injectable()
export class OptionalSessionGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<AuthedRequest>();
    request.customerId = customerIdFrom(request) ?? undefined;
    return true;
  }
}

export const CurrentCustomer = createParamDecorator(
  (_data: unknown, context: ExecutionContext): number | null => {
    const request = context.switchToHttp().getRequest<AuthedRequest>();
    return request.customerId ?? null;
  },
);
