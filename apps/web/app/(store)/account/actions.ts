"use server";

import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { signInRequest, signUpRequest } from "@/lib/api/auth";
import { logFailure } from "@/lib/log";
import { endSession, startSession } from "@/lib/session";

export type AuthState = { error?: string };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function text(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function messageFor(error: unknown, fallback: string): string {
  if (error instanceof ApiError) return error.message;
  logFailure("account:action", error);
  return fallback;
}

/**
 * Sign in with the password the customer already has in the old store.
 * Nothing is written here: the API verifies the hash and returns a token.
 */
export async function signIn(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const email = text(formData, "email").toLowerCase();
  const password = text(formData, "password");

  if (!EMAIL_RE.test(email)) return { error: "البريد الإلكتروني مش صحيح." };
  if (password.length === 0) return { error: "اكتب كلمة السر." };

  let token: string;
  try {
    token = (await signInRequest(email, password)).token;
  } catch (error) {
    return { error: messageFor(error, "تعذّر تسجيل الدخول الآن. جرّب تاني بعد شوية.") };
  }

  await startSession(token);
  redirect("/account");
}

/**
 * Create an account. The write happens in the API, behind ENABLE_DB_WRITES,
 * so the refusal message comes back from there.
 */
export async function signUp(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const firstname = text(formData, "firstname");
  const lastname = text(formData, "lastname");
  const email = text(formData, "email").toLowerCase();
  const telephone = text(formData, "telephone").replace(/[\s()-]/g, "");
  const password = text(formData, "password");
  const confirm = text(formData, "confirm");

  if (firstname.length < 2) return { error: "اكتب الاسم الأول." };
  if (lastname.length < 2) return { error: "اكتب اسم العائلة." };
  if (!EMAIL_RE.test(email)) return { error: "البريد الإلكتروني مش صحيح." };
  if (!/^\+?\d{8,15}$/.test(telephone)) return { error: "رقم الهاتف مش صحيح." };
  if (password.length < 6) return { error: "كلمة السر لازم 6 حروف على الأقل." };
  if (password !== confirm) return { error: "كلمة السر وتأكيدها مش متطابقين." };

  let token: string;
  try {
    token = (
      await signUpRequest({ firstname, lastname, email, telephone, password })
    ).token;
  } catch (error) {
    return { error: messageFor(error, "تعذّر إنشاء الحساب الآن. جرّب تاني بعد شوية.") };
  }

  await startSession(token);
  redirect("/account");
}

export async function signOut(): Promise<void> {
  await endSession();
  redirect("/");
}
