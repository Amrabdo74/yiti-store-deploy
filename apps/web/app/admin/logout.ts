"use server";

import { redirect } from "next/navigation";
import { endAdminSession } from "@/lib/admin-session";

/** Ends the admin session cookie and returns to the sign-in screen. */
export async function logout() {
  await endAdminSession();
  redirect("/admin/login");
}
