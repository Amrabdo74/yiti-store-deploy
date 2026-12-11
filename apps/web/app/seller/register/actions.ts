"use server";

import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { sellerRegisterRequest } from "@/lib/api/vendor";

export type RegisterField =
  | "firstname"
  | "lastname"
  | "email"
  | "telephone"
  | "password"
  | "confirm"
  | "storeName"
  | "storeCountry";

export type RegisterState = { errors?: Partial<Record<RegisterField, string>>; form?: string };

function text(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Field-level checks, so each message can sit under its own input. */
export function validateStep(fields: Record<string, string>, step: number): Partial<Record<RegisterField, string>> {
  const errors: Partial<Record<RegisterField, string>> = {};
  if (step === 1) {
    if (fields.firstname.length < 2) errors.firstname = "اكتب الاسم الأول.";
    if (fields.lastname.length < 2) errors.lastname = "اكتب اسم العائلة.";
    if (!EMAIL_RE.test(fields.email)) errors.email = "البريد الإلكتروني مش صحيح.";
    if (fields.telephone.replace(/\D/g, "").length < 8) errors.telephone = "رقم الهاتف لازم يكون 8 أرقام على الأقل.";
    if (fields.password.length < 6) errors.password = "كلمة السر لازم 6 حروف على الأقل.";
    if (fields.confirm !== fields.password) errors.confirm = "كلمة السر وتأكيدها مش متطابقين.";
  }
  if (step === 2) {
    if (fields.storeName.length < 2) errors.storeName = "اكتب اسم المتجر.";
    if (!fields.storeCountry || Number(fields.storeCountry) <= 0) errors.storeCountry = "اختار الدولة.";
  }
  return errors;
}

export async function registerSeller(_prev: RegisterState, formData: FormData): Promise<RegisterState> {
  const fields: Record<string, string> = {
    firstname: text(formData, "firstname"),
    lastname: text(formData, "lastname"),
    email: text(formData, "email").toLowerCase(),
    telephone: text(formData, "telephone"),
    password: text(formData, "password"),
    confirm: text(formData, "confirm"),
    storeName: text(formData, "storeName"),
    storeCountry: text(formData, "storeCountry"),
  };

  const errors = { ...validateStep(fields, 1), ...validateStep(fields, 2) };
  if (Object.keys(errors).length > 0) return { errors };

  try {
    await sellerRegisterRequest({
      firstname: fields.firstname,
      lastname: fields.lastname,
      email: fields.email,
      password: fields.password,
      confirm: fields.confirm,
      telephone: fields.telephone,
      storeName: fields.storeName,
      storePhone: text(formData, "storePhone"),
      storeAddress: text(formData, "storeAddress"),
      storeCity: text(formData, "storeCity"),
      storeCountry: Number(fields.storeCountry),
      storeState: Number(text(formData, "storeState") || 0),
      storeZipcode: text(formData, "storeZipcode"),
      bankDetails: text(formData, "bankDetails"),
    });
  } catch (error) {
    if (error instanceof ApiError) return { form: error.message };
    return { form: "تعذّر إنشاء الحساب الآن. جرّب تاني." };
  }

  redirect("/seller/register/done");
}
