import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { adminSetup, adminState } from "@/lib/api/admin";
import { startAdminSession } from "@/lib/admin-session";

export const metadata: Metadata = { title: "أول تشغيل" };
export const instant = false;

type Props = { searchParams: Promise<{ error?: string }> };

/**
 * First run only: it stops working the moment oc_user holds a row, and that
 * check runs in the API, not here.
 */
export default async function AdminSetupPage({ searchParams }: Props) {
  const { error } = await searchParams;
  const state = await adminState();
  if (state && !state.setupRequired) redirect("/admin/login");

  async function create(formData: FormData) {
    "use server";
    try {
      const result = await adminSetup({
        username: String(formData.get("username") ?? "").trim(),
        password: String(formData.get("password") ?? ""),
        firstname: String(formData.get("firstname") ?? "").trim(),
        lastname: String(formData.get("lastname") ?? "").trim(),
        email: String(formData.get("email") ?? "").trim(),
      });
      await startAdminSession(result.token);
    } catch (failure) {
      if (failure instanceof ApiError && (failure.status === 400 || failure.status === 409)) {
        redirect("/admin/setup?error=1");
      }
      throw failure;
    }
    redirect("/admin/orders");
  }

  return (
    <div className="mx-auto flex min-h-[70vh] w-full max-w-md flex-col justify-center">
      <h1 className="text-xl font-semibold text-ink">إنشاء حساب الأدمن</h1>
      <p className="mt-1 text-sm text-muted">
        الشاشة دي بتظهر مرة واحدة بس، قبل ما يكون فيه أي حساب أدمن. بعد كده الدخول بيكون من صفحة الدخول.
      </p>
      {error ? (
        <p className="mt-4 rounded-[var(--radius-card)] border border-accent-100 bg-accent-100/40 px-3 py-2 text-sm text-accent-600">
          البيانات مش مكتملة أو فيه حساب أدمن بالفعل. راجع الحقول (كلمة المرور 8 حروف على الأقل).
        </p>
      ) : null}
      <form action={create} className="mt-6 space-y-3">
        <label className="block text-sm">
          <span className="text-ink-soft">الاسم الأول</span>
          <input name="firstname" required className="mt-1 w-full rounded-[var(--radius-card)] border border-line bg-surface px-3 py-2" />
        </label>
        <label className="block text-sm">
          <span className="text-ink-soft">اسم العائلة</span>
          <input name="lastname" required className="mt-1 w-full rounded-[var(--radius-card)] border border-line bg-surface px-3 py-2" />
        </label>
        <label className="block text-sm">
          <span className="text-ink-soft">البريد</span>
          <input name="email" type="email" className="mt-1 w-full rounded-[var(--radius-card)] border border-line bg-surface px-3 py-2" />
        </label>
        <label className="block text-sm">
          <span className="text-ink-soft">اسم المستخدم</span>
          <input name="username" required autoComplete="username" className="mt-1 w-full rounded-[var(--radius-card)] border border-line bg-surface px-3 py-2" />
        </label>
        <label className="block text-sm">
          <span className="text-ink-soft">كلمة المرور</span>
          <input name="password" type="password" required minLength={8} autoComplete="new-password" className="mt-1 w-full rounded-[var(--radius-card)] border border-line bg-surface px-3 py-2" />
        </label>
        <button type="submit" className="w-full rounded-[var(--radius-card)] bg-brand-700 px-3 py-2 text-sm font-medium text-white hover:bg-brand-800">
          إنشاء الحساب
        </button>
      </form>
    </div>
  );
}
