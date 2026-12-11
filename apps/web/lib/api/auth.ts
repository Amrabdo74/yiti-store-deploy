import type { SignUpInput } from "@yiti/shared";
import { apiFetch } from "./client";

export type AuthResult = {
  token: string;
  customer: { id: number; firstname: string; lastname: string; email: string };
};

export async function signInRequest(email: string, password: string): Promise<AuthResult> {
  return apiFetch<AuthResult>("/api/auth/sign-in", { method: "POST", body: { email, password } });
}

export async function signUpRequest(input: SignUpInput): Promise<AuthResult> {
  return apiFetch<AuthResult>("/api/auth/sign-up", { method: "POST", body: input });
}
