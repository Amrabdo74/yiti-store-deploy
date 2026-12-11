import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { vendorLoginRequest } from "@/lib/api/vendor";
import { getVendorProfile, startVendorSession } from "@/lib/vendor-session";
import { ErrorNote, btnPrimary, fieldLabel, input } from "../../admin/ui";

export const metadata: Metadata = { title: "دخول البائع" };
export const instant = false;

type Props = { searchParams: Promise<{ error?: string; registered?: string }> };

const MESSAGES: Record<string, string> = {
  "1": "البريد الإلكتروني أو كلمة السر مش صحيحة.",
  "2": "مفيش متجر مرتبط بالحساب ده.",
  "3": "الحساب أو المتجر موقوف. كلّم إدارة المتجر.",
  "4": "تعذّر تسجيل الدخول الآن. جرّب تاني.",
};

export default async function SellerLoginPage({ searchParams }: Props) {
  const { error, registered } = await searchParams;
  const profile = await getVendorProfile();
  if (profile) redirect("/seller");

  async function signIn(formData: FormData) {
    "use server";
    const email = String(formData.get("email") ?? "").trim().toLowerCase();
    const password = String(formData.get("password") ?? "");

    try {
      const result = await vendorLoginRequest(email, password);
      await startVendorSession(result.token);
    } catch (failure) {
      if (failure instanceof ApiError) {
        if (failure.status === 401) redirect("/seller/login?error=1");
        if (failure.code === "no_store") redirect("/seller/login?error=2");
        if (failure.status === 403) redirect("/seller/login?error=3");
        redirect("/seller/login?error=4");
      }
      throw failure;
    }
    redirect("/seller");
  }

  return (
    <div className="mx-auto flex min-h-[70vh] w-full max-w-sm flex-col justify-center">
      <div className="rounded-[var(--radius-card)] border border-line bg-surface p-6 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
        <h1 className="text-lg font-semibold text-ink">دخول البائع</h1>
        <p className="mt-1 text-sm text-muted">بنفس بريد وكلمة سر حسابك في يتي.</p>

        {registered ? (
          <div className="mt-4 rounded-[var(--radius-control)] border border-brand-700/30 bg-brand-50 px-3 py-2 text-xs leading-6 text-brand-800">
            تم تسجيل طلبك، والمتجر مستني موافقة إدارة يتي. هتقدر تدخل لوحة البائع بعد ما يتفعّل، وبعدها تضيف منتجاتك وتستقبل أوردرات.
          </div>
        ) : null}

        {error ? (
          <div className="mt-4">
            <ErrorNote>{MESSAGES[error] ?? MESSAGES["4"]}</ErrorNote>
            {error === "2" ? (
              <p className="mt-2 text-xs text-muted">
                الحساب ده مش مرتبط بمتجر.{" "}
                <a className="text-brand-700 hover:underline" href="/seller/register">
                  كمّل تسجيل متجرك
                </a>
              </p>
            ) : null}
          </div>
        ) : null}

        <form action={signIn} className="mt-5 space-y-4">
          <label className="block">
            <span className={`mb-1 block ${fieldLabel}`}>البريد الإلكتروني</span>
            <input name="email" type="email" required autoComplete="email" autoFocus className={input} dir="ltr" />
          </label>
          <label className="block">
            <span className={`mb-1 block ${fieldLabel}`}>كلمة السر</span>
            <input name="password" type="password" required autoComplete="current-password" className={input} dir="ltr" />
          </label>
          <button type="submit" className={`${btnPrimary} w-full`}>
            دخول
          </button>
        </form>
      </div>
      <p className="mt-4 text-center text-xs text-muted">
        بائع جديد؟{" "}
        <a className="text-brand-700 hover:underline" href="/seller/register">
          سجّل هنا
        </a>
      </p>
      <p className="mt-2 text-center text-xs text-muted">
        مش بائع؟ <a className="text-brand-700 hover:underline" href="/">رجوع للمتجر</a>
      </p>
    </div>
  );
}
