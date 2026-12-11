import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { adminSignIn, adminState } from "@/lib/api/admin";
import { startAdminSession } from "@/lib/admin-session";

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
      <h1 className="text-xl font-semibold text-ink">دخول لوحة التحكم</h1>
      <p className="mt-1 text-sm text-muted">بنفس حساب الأدمن الخاص بالمتجر.</p>
      {error ? (
        <p className="mt-4 rounded-[var(--radius-card)] border border-accent-100 bg-accent-100/40 px-3 py-2 text-sm text-accent-600">
          اسم المستخدم أو كلمة المرور غلط.
        </p>
      ) : null}
      <form action={signIn} className="mt-6 space-y-3">
        <label className="block text-sm">
          <span className="text-ink-soft">اسم المستخدم</span>
          <input name="username" required autoComplete="username" className="mt-1 w-full rounded-[var(--radius-card)] border border-line bg-surface px-3 py-2" />
        </label>
        <label className="block text-sm">
          <span className="text-ink-soft">كلمة المرور</span>
          <input name="password" type="password" required autoComplete="current-password" className="mt-1 w-full rounded-[var(--radius-card)] border border-line bg-surface px-3 py-2" />
        </label>
        <button type="submit" className="w-full rounded-[var(--radius-card)] bg-brand-700 px-3 py-2 text-sm font-medium text-white hover:bg-brand-800">
          دخول
        </button>
      </form>
    </div>
  );
}
