import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { translator } from "@/lib/i18n/dictionaries";
import { localeHref, normalizeLocale } from "@/lib/i18n/config";
import { LocaleLink } from "@/lib/i18n/link";
import { LoginForm, WhatsAppLogin } from "@/components/store/account-forms";
import { getSessionCustomerId } from "@/lib/session";

export const instant = false;

/** Only a path inside this store may be returned to after signing in. */
function safeNext(value: string | string[] | undefined): string | null {
  const raw = Array.isArray(value) ? value[0] : value;
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) return null;
  return raw;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  return { title: translator(normalizeLocale((await params).locale))("تسجيل الدخول") };
}

export default async function LoginPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const locale = normalizeLocale((await params).locale);
  const t = translator(locale);
  const next = safeNext((await searchParams).next);

  // Someone already signed in who opens the login page belongs on their account,
  // the way the old store bounced them straight back.
  if ((await getSessionCustomerId()) !== null) redirect(localeHref(locale, next ?? "/account"));

  return (
    <div className="mx-auto w-full max-w-md px-4 py-10 sm:py-14">
      <h1 className="text-2xl font-semibold text-ink">{t("تسجيل الدخول")}</h1>
      <p className="mt-1 text-sm text-muted">{t("ادخل بنفس البريد وكلمة السر بتاعت حسابك في المتجر.")}</p>
      <div className="mt-6 rounded-[var(--radius-card)] border border-line bg-surface p-5">
        <LoginForm next={next ?? undefined} />
      </div>

      <div className="mt-4">
        <WhatsAppLogin />
      </div>
      <p className="mt-4 text-center text-sm text-muted">
        <LocaleLink href="/account/forgot" className="text-brand-700 hover:underline">
          {t("نسيت كلمة السر؟")}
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
