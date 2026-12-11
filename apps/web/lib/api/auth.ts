import type { SignUpInput } from "@yiti/shared";
import { apiFetch } from "./client";

export type AuthResult = {
  token: string;
  customer: { id: number; firstname: string; lastname: string; email: string };
};

export async function signInRequest(email: string, password: string): Promise<AuthResult> {
  return apiFetch<AuthResult>("/api/auth/sign-in", { method: "POST", body: { email, password } });
}

/** Asks the API to send a WhatsApp code to a phone that already has an account. */
export async function requestOtpRequest(phone: string): Promise<{ token: string; expiresInSeconds: number }> {
  return apiFetch<{ token: string; expiresInSeconds: number }>("/api/auth/otp/request", {
    method: "POST",
    body: { phone },
  });
}

/** Trades the code for a session, the way the old store signs in by WhatsApp. */
export async function verifyOtpRequest(token: string, code: string): Promise<AuthResult> {
  return apiFetch<AuthResult>("/api/auth/otp/verify", { method: "POST", body: { token, code } });
}

export async function signUpRequest(input: SignUpInput): Promise<AuthResult> {
  return apiFetch<AuthResult>("/api/auth/sign-up", { method: "POST", body: input });
}
