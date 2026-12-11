import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Password reset links, stateless.
 *
 * Nothing is stored: the token carries the customer id and an expiry, signed
 * with AUTH_SECRET, so a reset works without a table and without a write until
 * the customer actually sets a new password. The store has no working email, so
 * delivery sits behind RESET_EMAIL_ENABLED and the page says to contact the
 * store while it is off; nothing pretends to send mail.
 */
export const RESET_TTL_SECONDS = 60 * 30;

type ResetPayload = { customerId: number; exp: number };

function secret(): string | null {
  const value = process.env.AUTH_SECRET;
  return value && value.length >= 16 ? value : null;
}

function sign(body: string, key: string): string {
  return createHmac("sha256", key).update(body).digest("base64url");
}

export function emailDeliveryEnabled(): boolean {
  return process.env.RESET_EMAIL_ENABLED === "true";
}

export function createResetToken(customerId: number, now = Date.now()): string | null {
  const key = secret();
  if (!key) return null;
  const payload: ResetPayload = { customerId, exp: Math.floor(now / 1000) + RESET_TTL_SECONDS };
  const body = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  return `${body}.${sign(body, key)}`;
}

export function readResetToken(token: string, now = Date.now()): number | null {
  const key = secret();
  if (!key || !token.includes(".")) return null;
  const [body, signature] = token.split(".");
  if (!body || !signature) return null;
  const expected = sign(body, key);
  if (expected.length !== signature.length) return null;
  try {
    if (!timingSafeEqual(Buffer.from(expected), Buffer.from(signature))) return null;
  } catch {
    return null;
  }
  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as ResetPayload;
    if (typeof payload.customerId !== "number" || typeof payload.exp !== "number") return null;
    if (payload.exp * 1000 < now) return null;
    return payload.customerId;
  } catch {
    return null;
  }
}
