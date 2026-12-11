import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * An order token: the proof that whoever holds it placed that order.
 *
 * A guest has no session, so the order id alone — a small guessable number —
 * cannot be the thing that lets them pay. The token is signed with AUTH_SECRET
 * and carries the order and the customer it belongs to; the payment route
 * accepts it in place of a session, and nothing else does.
 */
function secret(): string | null {
  const value = process.env.AUTH_SECRET;
  return value && value.length >= 16 ? value : null;
}

function sign(data: string, key: string): string {
  return createHmac("sha256", key).update(data).digest("base64url");
}

export function createOrderToken(orderId: number, customerId: number): string | null {
  const key = secret();
  if (!key) return null;
  const body = Buffer.from(`${orderId}.${customerId}`, "utf8").toString("base64url");
  return `${body}.${sign(`order:${body}`, key)}`;
}

export type OrderTokenPayload = { orderId: number; customerId: number };

export function readOrderToken(token: string | undefined): OrderTokenPayload | null {
  const key = secret();
  if (!key || !token) return null;

  const [body, signature] = token.split(".");
  if (!body || !signature) return null;

  const expected = sign(`order:${body}`, key);
  const given = Buffer.from(signature, "utf8");
  const want = Buffer.from(expected, "utf8");
  if (given.length !== want.length || !timingSafeEqual(given, want)) return null;

  const [orderId, customerId] = Buffer.from(body, "base64url").toString("utf8").split(".");
  const parsedOrder = Number(orderId);
  const parsedCustomer = Number(customerId);
  if (!Number.isInteger(parsedOrder) || parsedOrder <= 0) return null;
  if (!Number.isInteger(parsedCustomer) || parsedCustomer < 0) return null;
  return { orderId: parsedOrder, customerId: parsedCustomer };
}
