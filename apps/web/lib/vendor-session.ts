import { cache } from "react";
import { cookies } from "next/headers";
import { apiFetch } from "./api/client";
import type { VendorProfile } from "./api/vendor";

/**
 * The seller session cookie.
 *
 * Same shape as the customer and admin cookies: the API signs and verifies the
 * token, the web only stores it httpOnly and forwards it as a bearer token. A
 * customer token carries no seller role, so it cannot open the seller API.
 */
export const VENDOR_COOKIE_NAME = "yiti_vendor_session";
export const VENDOR_MAX_AGE_SECONDS = 60 * 60 * 12;

export async function vendorToken(): Promise<string | null> {
  const store = await cookies();
  return store.get(VENDOR_COOKIE_NAME)?.value ?? null;
}

/** Only callable from a server action or route handler. */
export async function startVendorSession(token: string): Promise<void> {
  const store = await cookies();
  store.set(VENDOR_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: VENDOR_MAX_AGE_SECONDS,
  });
}

export async function endVendorSession(): Promise<void> {
  const store = await cookies();
  store.delete(VENDOR_COOKIE_NAME);
}

/** The signed-in seller, read fresh so a suspension shows on the next page. */
export const getVendorProfile = cache(async (): Promise<VendorProfile | null> => {
  const token = await vendorToken();
  if (!token) return null;
  try {
    return await apiFetch<VendorProfile>("/api/seller/me", { token });
  } catch {
    return null;
  }
});
