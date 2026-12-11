"use server";

import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { sellerRegisterRequest } from "@/lib/api/vendor";

export type RegisterState = { error?: string; problems?: string[] };

function text(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

/**
 * Creates the seller's account and their unpublished shop through the API,
 * then sends them to the sign-in screen: the shop waits for the admin.
 */
export async function registerSeller(_prev: RegisterState, formData: FormData): Promise<RegisterState> {
  const payload = {
    firstname: text(formData, "firstname"),
    lastname: text(formData, "lastname"),
    email: text(formData, "email").toLowerCase(),
    password: text(formData, "password"),
    confirm: text(formData, "confirm"),
    telephone: text(formData, "telephone"),
    storeName: text(formData, "storeName"),
    storePhone: text(formData, "storePhone"),
    storeAddress: text(formData, "storeAddress"),
    storeCity: text(formData, "storeCity"),
    storeCountry: Number(text(formData, "storeCountry") || 0),
    storeState: Number(text(formData, "storeState") || 0),
    storeZipcode: text(formData, "storeZipcode"),
    bankDetails: text(formData, "bankDetails"),
  };

  if (payload.firstname.length < 2) return { error: "اكتب الاسم الأول." };
  if (payload.lastname.length < 2) return { error: "اكتب اسم العائلة." };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(payload.email)) return { error: "البريد الإلكتروني مش صحيح." };
  if (payload.password.length < 6) return { error: "كلمة السر لازم ٦ حروف على الأقل." };
  if (payload.password !== payload.confirm) return { error: "كلمة السر وتأكيدها مش متطابقين." };
  if (payload.telephone.replace(/\D/g, "").length < 8) return { error: "رقم الهاتف مش صحيح." };
  if (payload.storeName.length < 2) return { error: "اكتب اسم المتجر." };
  if (!payload.storeCountry) return { error: "اختار الدولة." };

  try {
    await sellerRegisterRequest(payload);
  } catch (error) {
    if (error instanceof ApiError) return { error: error.message, problems: error.problems };
    return { error: "تعذّر إنشاء الحساب الآن. جرّب تاني." };
  }

  redirect("/seller/login?registered=1");
}
