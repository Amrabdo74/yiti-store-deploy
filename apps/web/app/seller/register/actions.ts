"use server";

import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { sellerRegisterRequest } from "@/lib/api/vendor";
import { validateStep, type RegisterState } from "./validation";

function text(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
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
