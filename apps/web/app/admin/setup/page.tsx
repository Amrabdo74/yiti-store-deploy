import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { adminSetup, adminState } from "@/lib/api/admin";
import { startAdminSession } from "@/lib/admin-session";
import { ErrorNote, btnPrimary, fieldLabel, input } from "../ui";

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
      <div className="rounded-[var(--radius-card)] border border-line bg-surface p-6 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
        <h1 className="text-lg font-semibold text-ink">إنشاء حساب الأدمن</h1>
        <p className="mt-1 text-sm leading-6 text-muted">
          الشاشة دي بتظهر مرة واحدة بس، قبل ما يكون فيه أي حساب أدمن. بعد كده الدخول بيكون من صفحة الدخول.
        </p>

        {error ? (
          <div className="mt-4">
            <ErrorNote>
              البيانات مش مكتملة أو فيه حساب أدمن بالفعل. راجع الحقول (كلمة المرور 8 حروف على الأقل).
            </ErrorNote>
          </div>
        ) : null}

        <form action={create} className="mt-5 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className={`mb-1 block ${fieldLabel}`}>الاسم الأول</span>
              <input name="firstname" required className={input} />
            </label>
            <label className="block">
              <span className={`mb-1 block ${fieldLabel}`}>اسم العائلة</span>
              <input name="lastname" required className={input} />
            </label>
          </div>
          <label className="block">
            <span className={`mb-1 block ${fieldLabel}`}>البريد</span>
            <input name="email" type="email" dir="ltr" className={`${input} text-start`} />
          </label>
          <label className="block">
            <span className={`mb-1 block ${fieldLabel}`}>اسم المستخدم</span>
            <input name="username" required autoComplete="username" dir="ltr" className={`${input} text-start`} />
          </label>
          <label className="block">
            <span className={`mb-1 block ${fieldLabel}`}>كلمة المرور</span>
            <input
              name="password"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              className={input}
            />
            <span className="mt-1 block text-xs text-muted">8 حروف على الأقل.</span>
          </label>
          <button type="submit" className={`${btnPrimary} w-full`}>
            إنشاء الحساب
          </button>
        </form>
      </div>
    </div>
  );
}
