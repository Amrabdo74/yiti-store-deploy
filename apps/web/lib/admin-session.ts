import { cookies } from "next/headers";

/**
 * The admin session cookie.
 *
 * Same shape as the customer one: the API signs and verifies the token, the web
 * only stores it httpOnly. A customer token carries no admin role, so it cannot
 * open the admin API.
 */
export const ADMIN_COOKIE_NAME = "yiti_admin_session";
export const ADMIN_MAX_AGE_SECONDS = 60 * 60 * 12;

export async function adminToken(): Promise<string | null> {
  const store = await cookies();
  return store.get(ADMIN_COOKIE_NAME)?.value ?? null;
}

/** Only callable from a server action or route handler. */
export async function startAdminSession(token: string): Promise<void> {
  const store = await cookies();
  store.set(ADMIN_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: ADMIN_MAX_AGE_SECONDS,
  });
}

export async function endAdminSession(): Promise<void> {
  const store = await cookies();
  store.delete(ADMIN_COOKIE_NAME);
}
