import { cookies } from "next/headers";
import {
  SESSION_COOKIE_NAME,
  SESSION_MAX_AGE_SECONDS,
  createSessionToken,
  readSessionToken,
} from "./token";

/** Cookie plumbing around the signed token in lib/auth/token.ts. */

/** The signed-in customer id for this request, or null. */
export async function getSessionCustomerId(): Promise<number | null> {
  const store = await cookies();
  return readSessionToken(store.get(SESSION_COOKIE_NAME)?.value);
}

/** Only callable from a server action or route handler. */
export async function startSession(customerId: number): Promise<boolean> {
  const token = createSessionToken(customerId);
  if (!token) return false;

  const store = await cookies();
  store.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
  return true;
}

export async function endSession(): Promise<void> {
  const store = await cookies();
  store.delete(SESSION_COOKIE_NAME);
}
