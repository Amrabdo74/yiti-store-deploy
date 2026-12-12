import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { translator } from "@/lib/i18n/dictionaries";
import { localeHref, normalizeLocale } from "@/lib/i18n/config";
import { LocaleLink } from "@/lib/i18n/link";
import { RegisterForm } from "@/components/store/account-forms";
import { getSessionCustomerId } from "@/lib/session";

export const instant = false;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  return { title: translator(normalizeLocale((await params).locale))("إنشاء حساب") };
}

export default async function RegisterPage({ params }: { params: Promise<{ locale: string }> }) {
  const locale = normalizeLocale((await params).locale);
  const t = translator(locale);

  // A customer who already has a session does not need a second account.
  if ((await getSessionCustomerId()) !== null) redirect(localeHref(locale, "/account"));

  return (
    <div className="mx-auto w-full max-w-lg px-4 py-10 sm:py-14">
      <h1 className="text-2xl font-semibold text-ink">{t("إنشاء حساب")}</h1>
      <p className="mt-1 text-sm text-muted">{t("حساب واحد بيتابع بيه طلباتك وعناوينك.")}</p>
      <div className="mt-6 rounded-[var(--radius-card)] border border-line bg-surface p-5">
        <RegisterForm />
      </div>
      <p className="mt-4 text-center text-sm text-muted">
        {t("عندك حساب؟")}{" "}
        <LocaleLink href="/account/login" className="text-brand-700 hover:underline">
          {t("تسجيل الدخول")}
        </LocaleLink>
      </p>
    </div>
  );
}
