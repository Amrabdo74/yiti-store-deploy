"use server";

import { redirect } from "next/navigation";
import { hashOcPassword, makeSalt, verifyOcPassword } from "@/lib/auth/password";
import { endSession, startSession } from "@/lib/auth/session";
import { dbWritesEnabled } from "@/lib/flags";
import { logFailure } from "@/lib/log";
import { getDefaultLanguage } from "@/lib/queries/languages";
import {
  createCustomer,
  emailExists,
  findCustomerByEmail,
} from "@/lib/queries/customers";

export type AuthState = { error?: string };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function text(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

/**
 * Sign in with the password the customer already has in the old store.
 * Nothing is written: the session is a signed cookie.
 */
export async function signIn(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const email = text(formData, "email").toLowerCase();
  const password = text(formData, "password");

  if (!EMAIL_RE.test(email)) return { error: "البريد الإلكتروني مش صحيح." };
  if (password.length === 0) return { error: "اكتب كلمة السر." };

  let customerId: number | null = null;
  try {
    const customer = await findCustomerByEmail(email);
    // Same message for "no such account" and "wrong password": the form must
    // not reveal which emails exist.
    if (!customer || !verifyOcPassword(password, customer.passwordHash, customer.salt)) {
      return { error: "البريد الإلكتروني أو كلمة السر مش صحيحة." };
    }
    if (!customer.status) return { error: "الحساب موقوف. كلّم خدمة العملاء." };
    customerId = customer.id;
  } catch (error) {
    logFailure("account:sign-in", error);
    return { error: "تعذّر تسجيل الدخول الآن. جرّب تاني بعد شوية." };
  }

  const started = await startSession(customerId);
  if (!started) return { error: "تسجيل الدخول مش مفعّل في البيئة دي (AUTH_SECRET مش مضبوط)." };

  redirect("/account");
}

/**
 * Create an account. This writes to oc_customer, so it stays behind
 * ENABLE_DB_WRITES and refuses to run when the switch is off.
 */
export async function signUp(_prev: AuthState, formData: FormData): Promise<AuthState> {
  if (!dbWritesEnabled()) {
    return {
      error: "إنشاء الحسابات متوقف في البيئة دي (ENABLE_DB_WRITES=false).",
    };
  }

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

  let customerId: number | null = null;
  try {
    if (await emailExists(email)) {
      return { error: "فيه حساب مسجّل بالبريد ده بالفعل." };
    }
    const language = await getDefaultLanguage();
    const salt = makeSalt();
    customerId = await createCustomer({
      languageId: language?.id ?? 1,
      firstname: firstname.slice(0, 32),
      lastname: lastname.slice(0, 32),
      email: email.slice(0, 96),
      telephone: telephone.slice(0, 32),
      passwordHash: hashOcPassword(password, salt),
      salt,
    });
  } catch (error) {
    logFailure("account:sign-up", error);
    return { error: "تعذّر إنشاء الحساب الآن. جرّب تاني بعد شوية." };
  }

  const started = await startSession(customerId);
  if (!started) return { error: "تم إنشاء الحساب، بس تسجيل الدخول مش مفعّل في البيئة دي." };

  redirect("/account");
}

export async function signOut(): Promise<void> {
  await endSession();
  redirect("/");
}
