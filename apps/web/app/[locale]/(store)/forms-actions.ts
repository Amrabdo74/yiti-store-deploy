"use server";

import { ApiError } from "@/lib/api/client";
import { apiFetch } from "@/lib/api/client";

/** A visitor's newsletter sign-up. */
export async function subscribeNewsletter(_prev: { ok?: boolean; error?: string }, formData: FormData) {
  const email = String(formData.get("email") ?? "").trim();
  if (email === "") return { error: "اكتب بريدك الإلكتروني." };
  try {
    const result = await apiFetch<{ already: boolean }>("/api/newsletter", { method: "POST", body: { email } });
    return { ok: true, already: result.already };
  } catch (failure) {
    if (failure instanceof ApiError) return { error: failure.message };
    return { error: "تعذّر الاشتراك دلوقتي. جرّب تاني." };
  }
}

/** A visitor's message from the contact page. */
export async function sendContactMessage(_prev: { ok?: boolean; error?: string }, formData: FormData) {
  const body = {
    name: String(formData.get("name") ?? "").trim(),
    email: String(formData.get("email") ?? "").trim(),
    phone: String(formData.get("phone") ?? "").trim(),
    message: String(formData.get("message") ?? "").trim(),
  };
  try {
    await apiFetch<{ ok: boolean }>("/api/contact", { method: "POST", body });
    return { ok: true };
  } catch (failure) {
    if (failure instanceof ApiError) return { error: failure.message };
    return { error: "تعذّر إرسال الرسالة دلوقتي. جرّب تاني." };
  }
}
