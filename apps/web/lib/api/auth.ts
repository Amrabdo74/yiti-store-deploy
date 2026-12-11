import type { SignUpInput } from "@yiti/shared";
import { apiFetch } from "./client";

export type AuthResult = {
  token: string;
  customer: { id: number; firstname: string; lastname: string; email: string };
};

export async function signInRequest(email: string, password: string): Promise<AuthResult> {
  return apiFetch<AuthResult>("/api/auth/sign-in", { method: "POST", body: { email, password } });
}

export type OtpChallengeResult = {
  token: string;
  expiresInSeconds: number;
  /** Seconds before another code may be sent to this phone; the API enforces it. */
  resendInSeconds: number;
};

/**
 * Asks the API to send a WhatsApp code to a phone that already has an account.
 * Passing the previous token lets the API refuse a resend inside its own
 * sixty-second window instead of trusting the browser.
 */
export async function requestOtpRequest(
  phone: string,
  previousToken?: string,
): Promise<OtpChallengeResult> {
  return apiFetch<OtpChallengeResult>("/api/auth/otp/request", {
    method: "POST",
    body: previousToken ? { phone, previousToken } : { phone },
  });
}

/** Trades the code for a session, the way the old store signs in by WhatsApp. */
export async function verifyOtpRequest(token: string, code: string): Promise<AuthResult> {
  return apiFetch<AuthResult>("/api/auth/otp/verify", { method: "POST", body: { token, code } });
}

export async function signUpRequest(input: SignUpInput): Promise<AuthResult> {
  return apiFetch<AuthResult>("/api/auth/sign-up", { method: "POST", body: input });
}

/** Starts a password reset. The API answers the same way for every address. */
export async function requestPasswordReset(email: string): Promise<{ delivered: boolean; token?: string }> {
  return apiFetch<{ delivered: boolean; token?: string }>("/api/auth/reset/request", {
    method: "POST",
    body: { email },
  });
}

/** Sets the new password from a reset link and signs the customer in. */
export async function confirmPasswordReset(token: string, password: string): Promise<AuthResult> {
  return apiFetch<AuthResult>("/api/auth/reset/confirm", { method: "POST", body: { token, password } });
}
