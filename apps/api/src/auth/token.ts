import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Session token signing, kept free of framework imports so the logic can be
 * checked directly (scripts/auth-check.mjs).
 *
 * No session table is written: the token carries the customer id and an
 * expiry, signed with AUTH_SECRET (HMAC-SHA256). Without AUTH_SECRET the
 * storefront runs signed-out rather than falling back to something weaker.
 */
export const SESSION_COOKIE_NAME = "yiti_session";
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30;

type SessionPayload = { customerId: number; exp: number };

function secret(): string | null {
  const value = process.env.AUTH_SECRET;
  return value && value.length >= 16 ? value : null;
}

function sign(data: string, key: string): string {
  return createHmac("sha256", key).update(data).digest("base64url");
}

export function createSessionToken(customerId: number, now = Date.now()): string | null {
  const key = secret();
  if (!key) return null;

  const payload: SessionPayload = {
    customerId,
    exp: Math.floor(now / 1000) + SESSION_MAX_AGE_SECONDS,
  };
  const body = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  return `${body}.${sign(body, key)}`;
}

export function readSessionToken(token: string | undefined, now = Date.now()): number | null {
  const key = secret();
  if (!key || !token) return null;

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
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as SessionPayload;
    if (typeof payload.customerId !== "number" || typeof payload.exp !== "number") return null;
    if (payload.exp * 1000 < now) return null;
    return payload.customerId;
  } catch {
    return null;
  }
}

/** Admin sessions are separate from customer ones: different cookie, role claim. */
export const ADMIN_COOKIE_NAME = "yiti_admin_session";
export const ADMIN_MAX_AGE_SECONDS = 60 * 60 * 12;

type AdminPayload = { adminId: number; role: "admin"; exp: number };

export function createAdminToken(adminId: number, now = Date.now()): string | null {
  const key = secret();
  if (!key) return null;
  const payload: AdminPayload = {
    adminId,
    role: "admin",
    exp: Math.floor(now / 1000) + ADMIN_MAX_AGE_SECONDS,
  };
  const body = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  return `${body}.${sign(body, key)}`;
}

export function readAdminToken(token: string | undefined, now = Date.now()): number | null {
  const key = secret();
  if (!key || !token) return null;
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
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as AdminPayload;
    if (payload.role !== "admin" || typeof payload.adminId !== "number") return null;
    if (typeof payload.exp !== "number" || payload.exp * 1000 < now) return null;
    return payload.adminId;
  } catch {
    return null;
  }
}

/**
 * Seller sessions are a third kind, separate from customers and admins: the
 * token carries the seller's customer id and a `vendor` role, so a customer
 * token can never open a seller screen and a seller token never opens the
 * storefront's own account pages.
 */
export const VENDOR_COOKIE_NAME = "yiti_vendor_session";
export const VENDOR_MAX_AGE_SECONDS = 60 * 60 * 12;

type VendorPayload = { sellerId: number; role: "vendor"; exp: number };

export function createVendorToken(sellerId: number, now = Date.now()): string | null {
  const key = secret();
  if (!key) return null;
  const payload: VendorPayload = {
    sellerId,
    role: "vendor",
    exp: Math.floor(now / 1000) + VENDOR_MAX_AGE_SECONDS,
  };
  const body = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  return `${body}.${sign(body, key)}`;
}

export function readVendorToken(token: string | undefined, now = Date.now()): number | null {
  const key = secret();
  if (!key || !token) return null;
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
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as VendorPayload;
    if (payload.role !== "vendor" || typeof payload.sellerId !== "number") return null;
    if (typeof payload.exp !== "number" || payload.exp * 1000 < now) return null;
    return payload.sellerId;
  } catch {
    return null;
  }
}
