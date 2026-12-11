"use server";

import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { sellerRegisterRequest } from "@/lib/api/vendor";
import { validateAll, type RegisterState } from "./validation";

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
    storePhone: text(formData, "storePhone"),
    storeCountry: text(formData, "storeCountry"),
    storeState: text(formData, "storeState"),
    storeCity: text(formData, "storeCity"),
    storeZipcode: text(formData, "storeZipcode"),
    storeAddress: text(formData, "storeAddress"),
    bankDetails: text(formData, "bankDetails"),
    storeTin: text(formData, "storeTin"),
    sellerPaypal: text(formData, "sellerPaypal"),
    terms: formData.get("terms") === "on" ? "on" : "",
    storeLogo: text(formData, "storeLogo"),
    storeBanner: text(formData, "storeBanner"),
  };

  // The account is only created once all three steps are complete, so the
  // payment details the admin pays the seller from are never skipped.
  const errors = validateAll(fields);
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
      storePhone: fields.storePhone,
      storeAddress: fields.storeAddress,
      storeCity: fields.storeCity,
      storeCountry: Number(fields.storeCountry),
      storeState: Number(fields.storeState || 0),
      storeZipcode: fields.storeZipcode,
      bankDetails: fields.bankDetails,
      storeTin: fields.storeTin,
      sellerPaypal: fields.sellerPaypal,
      storeLogo: fields.storeLogo,
      storeBanner: fields.storeBanner,
    });
  } catch (error) {
    if (error instanceof ApiError) {
      // An address that is already taken belongs under the email field, not in
      // a line at the bottom of a step the shopper cannot see.
      if (error.code === "email_taken" || error.code === "invalid_email") {
        return { errors: { email: error.message } };
      }
      return { form: error.message };
    }
    return { form: "تعذّر إنشاء الحساب الآن. جرّب تاني." };
  }

  redirect("/seller/login?registered=1");
}
