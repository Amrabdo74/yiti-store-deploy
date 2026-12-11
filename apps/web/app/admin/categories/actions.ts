"use server";

import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { adminCreateCategory } from "@/lib/api/admin";

/** Adds a category from the tree screen; its picture is set on the edit screen. */
export async function createCategory(formData: FormData): Promise<void> {
  const body = {
    name: String(formData.get("name") ?? "").trim(),
    description: "",
    parentId: Number(formData.get("parentId") ?? "0"),
    sortOrder: Number(formData.get("sortOrder") ?? "0"),
    status: formData.get("status") === "on",
  };
  try {
    await adminCreateCategory(body);
  } catch (failure) {
    if (failure instanceof ApiError) redirect("/admin/categories?error=1");
    throw failure;
  }
  redirect("/admin/categories?saved=1");
}
