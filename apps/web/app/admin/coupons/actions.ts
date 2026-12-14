"use server";

import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { adminCreateCoupon, adminDeleteCoupon, adminUpdateCoupon, type CouponInput } from "@/lib/api/admin";

/** Reads the coupon form once, for both the add and the edit action. */
function read(formData: FormData): CouponInput {
  const date = (name: string) => {
    const value = String(formData.get(name) ?? "").trim();
    return value === "" ? null : value;
  };
  return {
    name: String(formData.get("name") ?? "").trim(),
    code: String(formData.get("code") ?? "").trim().toUpperCase(),
    type: formData.get("type") === "F" ? "F" : "P",
    discount: Number(formData.get("discount") ?? "0"),
    total: Number(formData.get("total") ?? "0"),
    shipping: formData.get("shipping") === "on",
    logged: formData.get("logged") === "on",
    status: formData.get("status") === "on",
    dateStart: date("dateStart"),
    dateEnd: date("dateEnd"),
    usesTotal: Number(formData.get("usesTotal") ?? "0"),
    usesCustomer: String(formData.get("usesCustomer") ?? "").trim(),
  };
}

export async function createCoupon(formData: FormData): Promise<void> {
  try {
    await adminCreateCoupon(read(formData));
  } catch (failure) {
    if (failure instanceof ApiError) {
      redirect(`/admin/coupons?error=${failure.code === "duplicate_code" ? "duplicate" : "1"}`);
    }
    throw failure;
  }
  redirect("/admin/coupons?saved=1");
}

export async function updateCoupon(id: number, formData: FormData): Promise<void> {
  try {
    await adminUpdateCoupon(id, read(formData));
  } catch (failure) {
    if (failure instanceof ApiError) {
      redirect(`/admin/coupons/${id}?error=${failure.code === "duplicate_code" ? "duplicate" : "1"}`);
    }
    throw failure;
  }
  redirect(`/admin/coupons/${id}?saved=1`);
}

export async function deleteCoupon(id: number): Promise<void> {
  try {
    await adminDeleteCoupon(id);
  } catch (failure) {
    if (failure instanceof ApiError) redirect("/admin/coupons?error=1");
    throw failure;
  }
  redirect("/admin/coupons?saved=1");
}
