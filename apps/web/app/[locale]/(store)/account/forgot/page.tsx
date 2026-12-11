import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { translator } from "@/lib/i18n/dictionaries";
import { normalizeLocale } from "@/lib/i18n/config";
import { LocaleLink } from "@/lib/i18n/link";
import { requestPasswordReset } from "@/lib/api/auth";

export const instant = false;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  return { title: translator(normalizeLocale((await params).locale))("استعادة كلمة السر") };
}

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ sent?: string }>;
};

export default async function ForgotPasswordPage({ params, searchParams }: Props) {
  const t = translator(normalizeLocale((await params).locale));
  const { sent } = await searchParams;

  async function submit(formData: FormData) {
    "use server";
    const email = String(formData.get("email") ?? "").trim();
    await requestPasswordReset(email).catch(() => ({ delivered: false }));
    redirect("/account/forgot?sent=1");
  }

  return (
    <div className="mx-auto flex min-h-[58vh] w-full max-w-md flex-col justify-center px-4 py-10 sm:py-14">
      <h1 className="text-2xl font-semibold text-ink">{t("استعادة كلمة السر")}</h1>
      <p className="mt-1 text-sm text-muted">
        {t("اكتب بريدك اللي سجلت بيه، وهنراجع طلبك.")}
      </p>

      {sent ? (
        <div className="mt-5 rounded-[var(--radius-card)] border border-line bg-surface p-4 text-sm text-ink-soft">
          <p>{t("وصلنا طلبك. لو البريد مسجل عندنا هيتم التواصل معاك لاستعادة الحساب.")}</p>
          <p className="mt-2">
            {t("المتجر مش بيبعت إيميل استعادة تلقائي حاليًا، فالتواصل بيتم من خدمة العملاء.")}
          </p>
        </div>
      ) : (
        <form action={submit} className="mt-6 space-y-3 rounded-[var(--radius-card)] border border-line bg-surface p-5">
          <label className="block text-sm">
            <span className="text-ink-soft">{t("البريد الإلكتروني")}</span>
            <input
              name="email"
              type="email"
              required
              autoComplete="email"
              className="mt-1 w-full rounded-[var(--radius-card)] border border-line bg-surface px-3 py-2"
            />
          </label>
          <button
            type="submit"
            className="w-full rounded-[var(--radius-card)] bg-brand-700 px-3 py-2 text-sm font-medium text-white hover:bg-brand-800"
          >
            {t("إرسال الطلب")}
          </button>
        </form>
      )}

      <p className="mt-4 text-center text-sm text-muted">
        <LocaleLink href="/account/login" className="text-brand-700 hover:underline">
          {t("رجوع لتسجيل الدخول")}
        </LocaleLink>
      </p>
    </div>
  );
}
