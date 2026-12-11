import { cache } from "react";
import { cookies } from "next/headers";
import type { CustomerProfile } from "@yiti/shared";
import { apiFetch } from "./api/client";

/**
 * The customer session cookie.
 *
 * The token is signed and verified by the API (AUTH_SECRET lives there, not
 * here). The web only stores it, httpOnly, and forwards it as a bearer token,
 * so a tampered cookie gets a 401 from the API rather than a forged identity.
 */
export const SESSION_COOKIE_NAME = "yiti_session";
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30;

/** The raw token for this request, or null when signed out. */
export async function authToken(): Promise<string | null> {
  const store = await cookies();
  return store.get(SESSION_COOKIE_NAME)?.value ?? null;
}

/** Only callable from a server action or route handler. */
export async function startSession(token: string): Promise<void> {
  const store = await cookies();
  store.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
}

export async function endSession(): Promise<void> {
  const store = await cookies();
  store.delete(SESSION_COOKIE_NAME);
}

/**
 * The signed-in customer id, as the API sees it. Asked once per request.
 */
export const getSessionCustomerId = cache(async (): Promise<number | null> => {
  const token = await authToken();
  if (!token) return null;
  try {
    const profile = await apiFetch<CustomerProfile>("/api/auth/me", { token });
    return profile.id;
  } catch {
    return null;
  }
});
