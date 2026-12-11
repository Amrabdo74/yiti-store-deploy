import { redirect } from "next/navigation";
import { adminState } from "@/lib/api/admin";

export const instant = false;

export default async function AdminIndex() {
  const state = await adminState();
  if (!state) redirect("/admin/login");
  if (state.setupRequired) redirect("/admin/setup");
  if (!state.signedIn) redirect("/admin/login");
  redirect("/admin/orders");
}
