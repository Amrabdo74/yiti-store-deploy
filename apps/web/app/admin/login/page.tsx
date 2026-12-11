import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { adminSignIn, adminState } from "@/lib/api/admin";
import { startAdminSession } from "@/lib/admin-session";
import { ErrorNote, btnPrimary, fieldLabel, input } from "../ui";

export const metadata: Metadata = { title: "دخول لوحة التحكم" };
export const instant = false;

type Props = { searchParams: Promise<{ error?: string }> };

export default async function AdminLoginPage({ searchParams }: Props) {
  const { error } = await searchParams;
  const state = await adminState();
  if (state?.setupRequired) redirect("/admin/setup");

  async function signIn(formData: FormData) {
    "use server";
    const username = String(formData.get("username") ?? "").trim();
    const password = String(formData.get("password") ?? "");
    try {
      const result = await adminSignIn({ username, password });
      await startAdminSession(result.token);
    } catch (failure) {
      if (failure instanceof ApiError && failure.status === 401) redirect("/admin/login?error=1");
      throw failure;
    }
    redirect("/admin/orders");
  }

  return (
    <div className="mx-auto flex min-h-[70vh] w-full max-w-sm flex-col justify-center">
      <div className="rounded-[var(--radius-card)] border border-line bg-surface p-6 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
        <h1 className="text-lg font-semibold text-ink">دخول لوحة التحكم</h1>
        <p className="mt-1 text-sm text-muted">بنفس حساب الأدمن الخاص بالمتجر.</p>

        {error ? (
          <div className="mt-4">
            <ErrorNote>اسم المستخدم أو كلمة المرور غلط.</ErrorNote>
          </div>
        ) : null}

        <form action={signIn} className="mt-5 space-y-4">
          <label className="block">
            <span className={`mb-1 block ${fieldLabel}`}>اسم المستخدم</span>
            <input
              name="username"
              required
              autoComplete="username"
              autoFocus
              className={input}
            />
          </label>
          <label className="block">
            <span className={`mb-1 block ${fieldLabel}`}>كلمة المرور</span>
            <input
              name="password"
              type="password"
              required
              autoComplete="current-password"
              className={input}
            />
          </label>
          <button type="submit" className={`${btnPrimary} w-full`}>
            دخول
          </button>
        </form>
      </div>
    </div>
  );
}
