import type { Metadata } from "next";
import { LocaleLink } from "@/lib/i18n/link";
import { RegisterForm } from "@/components/store/account-forms";

export const metadata: Metadata = { title: "إنشاء حساب" };

export default function RegisterPage() {
  return (
    <div className="mx-auto w-full max-w-lg px-4 py-10 sm:py-14">
      <h1 className="text-2xl font-semibold text-ink">إنشاء حساب</h1>
      <p className="mt-1 text-sm text-muted">حساب واحد بيتابع بيه طلباتك وعناوينك.</p>
      <div className="mt-6 rounded-[var(--radius-card)] border border-line bg-surface p-5">
        <RegisterForm />
      </div>
      <p className="mt-4 text-center text-sm text-muted">
        عندك حساب؟{" "}
        <LocaleLink href="/account/login" className="text-brand-700 hover:underline">
          تسجيل الدخول
        </LocaleLink>
      </p>
    </div>
  );
}
