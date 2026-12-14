import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { adminSignIn, adminState } from "@/lib/api/admin";
import { startAdminSession } from "@/lib/admin-session";
import { ErrorNote, btnPrimary, fieldLabel, input } from "../ui";

export const metadata: Metadata = { title: "دخول لوحة التحكم" };
export const instant = false;

type Props = { searchParams: Promise<{ error?: string; reason?: string }> };

export default async function AdminLoginPage({ searchParams }: Props) {
  const { error, reason } = await searchParams;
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
      // Anything else - the store service unreachable, a missing signing secret -
      // is said on the page. A raw error screen tells the person nothing and
      // hides which of the two it is.
      if (failure instanceof ApiError) {
        redirect(`/admin/login?error=service&reason=${encodeURIComponent(failure.message)}`);
      }
      redirect(`/admin/login?error=service&reason=${encodeURIComponent("تعذّر الدخول دلوقتي.")}`);
    }
    redirect("/admin/orders");
  }

  return (
    <div className="mx-auto flex min-h-[70vh] w-full max-w-sm flex-col justify-center">
      {/* The old admin login page's own branding, as it stands today on the store: the logo above
          the card, its English welcome, the Arabic line under it, and the shop's copyright below.
          The form, the fields and the button stay ours. */}
      <div className="mb-6 flex justify-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/yiti-logo.png" alt="يتي | Yiti" className="h-10 w-auto" />
      </div>
      <div className="rounded-[var(--radius-card)] border border-line bg-surface p-6 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
        <h1 className="text-lg font-semibold text-ink" dir="ltr">Welcome Back !</h1>
        <p className="mt-1 text-sm text-muted">الرجاء ادخل بيانات تسجيل الدخول.</p>

        {error ? (
          <div className="mt-4">
            <ErrorNote>{error === "service" && reason ? reason : "اسم المستخدم أو كلمة المرور غلط."}</ErrorNote>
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
      <p className="mt-6 text-center text-xs text-muted">© {new Date().getFullYear()} يتي | Yiti</p>
    </div>
  );
}
