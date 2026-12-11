import type { Metadata } from "next";
import { LocaleLink } from "@/lib/i18n/link";
import { LoginForm } from "@/components/store/account-forms";

export const metadata: Metadata = { title: "تسجيل الدخول" };

export default function LoginPage() {
  return (
    <div className="mx-auto w-full max-w-md px-4 py-10 sm:py-14">
      <h1 className="text-2xl font-semibold text-ink">تسجيل الدخول</h1>
      <p className="mt-1 text-sm text-muted">ادخل بنفس البريد وكلمة السر بتاعت حسابك في المتجر.</p>
      <div className="mt-6 rounded-[var(--radius-card)] border border-line bg-surface p-5">
        <LoginForm />
      </div>
      <p className="mt-4 text-center text-sm text-muted">
        مفيش حساب؟{" "}
        <LocaleLink href="/account/register" className="text-brand-700 hover:underline">
          إنشاء حساب
        </LocaleLink>
      </p>
    </div>
  );
}
