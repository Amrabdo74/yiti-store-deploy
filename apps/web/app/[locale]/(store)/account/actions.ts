"use server";

import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { requestOtpRequest, signInRequest, signUpRequest, verifyOtpRequest } from "@/lib/api/auth";
import { logFailure } from "@/lib/log";
import { endSession, startSession } from "@/lib/session";

export type AuthState = {
  error?: string;
  notice?: string;
  otpToken?: string;
  /** The phone the code went to, kept so a resend can name it again. */
  phone?: string;
  resendInSeconds?: number;
};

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

/** Where to land after signing in: the page that sent the customer here, if any. */
function afterSignIn(formData: FormData): string {
  const next = text(formData, "next");
  return next.startsWith("/") && !next.startsWith("//") ? next : "/account";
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
  redirect(afterSignIn(formData));
}

/**
 * WhatsApp sign-in, step one: the API sends a code to the phone on the account.
 * The token it returns proves which phone the code was issued for; the code
 * itself never reaches this server.
 */
export async function requestOtp(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const phone = text(formData, "phone").replace(/[^\d+]/g, "");
  if (phone.length < 8) return { error: "اكتب رقم الواتساب كامل مع كود الدولة." };

  try {
    const challenge = await requestOtpRequest(phone);
    return {
      otpToken: challenge.token,
      phone,
      resendInSeconds: challenge.resendInSeconds,
      notice: "بعتنالك رمز على الواتساب. اكتبه تحت.",
    };
  } catch (error) {
    return { error: messageFor(error, "تعذّر إرسال الرمز. جرّب تاني.") };
  }
}

/**
 * A new code for the same phone.
 *
 * This used to be the verify form's own submit button, so pressing it sent an
 * empty code instead of asking for a new one, and a customer whose code never
 * arrived had no way forward. It is a separate action with its own token.
 */
export async function resendOtp(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const phone = text(formData, "phone").replace(/[^\d+]/g, "");
  const previousToken = text(formData, "otpToken");
  if (phone.length < 8) return { error: "اطلب الرمز الأول." };

  try {
    const challenge = await requestOtpRequest(phone, previousToken || undefined);
    return {
      otpToken: challenge.token,
      phone,
      resendInSeconds: challenge.resendInSeconds,
      notice: "بعتنالك رمز جديد على نفس الرقم.",
    };
  } catch (error) {
    // Keep the code the customer already has: a refused resend must not throw
    // away a code that may still work.
    return {
      otpToken: previousToken,
      phone,
      error: messageFor(error, "تعذّر إرسال رمز جديد. جرّب تاني."),
    };
  }
}

/** Step two: the code becomes a session. */
export async function verifyOtp(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const token = text(formData, "otpToken");
  const code = text(formData, "code");
  if (token === "") return { error: "اطلب رمز الواتساب الأول." };
  if (code.length < 4) return { error: "اكتب الرمز اللي وصلك." };

  let session: string;
  try {
    session = (await verifyOtpRequest(token, code)).token;
  } catch (error) {
    return { otpToken: token, error: messageFor(error, "تعذّر التحقق من الرمز.") };
  }

  await startSession(session);
  redirect(afterSignIn(formData));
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
  redirect(afterSignIn(formData));
}

export async function signOut(): Promise<void> {
  await endSession();
  redirect("/");
}
