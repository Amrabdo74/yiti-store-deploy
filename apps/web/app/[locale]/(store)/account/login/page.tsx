import type { Metadata } from "next";
import { translator } from "@/lib/i18n/dictionaries";
import { normalizeLocale } from "@/lib/i18n/config";
import { LocaleLink } from "@/lib/i18n/link";
import { LoginForm, WhatsAppLogin } from "@/components/store/account-forms";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  return { title: translator(normalizeLocale((await params).locale))("تسجيل الدخول") };
}

export default async function LoginPage({ params }: { params: Promise<{ locale: string }> }) {
  const t = translator(normalizeLocale((await params).locale));
  return (
    <div className="mx-auto w-full max-w-md px-4 py-10 sm:py-14">
      <h1 className="text-2xl font-semibold text-ink">{t("تسجيل الدخول")}</h1>
      <p className="mt-1 text-sm text-muted">{t("ادخل بنفس البريد وكلمة السر بتاعت حسابك في المتجر.")}</p>
      <div className="mt-6 rounded-[var(--radius-card)] border border-line bg-surface p-5">
        <LoginForm />
      </div>

      <div className="mt-4">
        <WhatsAppLogin />
      </div>
      {/* There is no reset email yet, so the way back into an account is a
          person, not a form that would silently do nothing. */}
      <p className="mt-4 text-center text-sm text-muted">
        <LocaleLink href="/contact" className="text-brand-700 hover:underline">
          {t("نسيت كلمة السر؟ تواصل معنا")}
        </LocaleLink>
      </p>
      <p className="mt-2 text-center text-sm text-muted">
        {t("مفيش حساب؟")}{" "}
        <LocaleLink href="/account/register" className="text-brand-700 hover:underline">
          {t("إنشاء حساب")}
        </LocaleLink>
      </p>
    </div>
  );
}
