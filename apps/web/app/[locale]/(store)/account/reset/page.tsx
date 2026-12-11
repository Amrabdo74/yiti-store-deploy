import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { translator } from "@/lib/i18n/dictionaries";
import { normalizeLocale } from "@/lib/i18n/config";
import { LocaleLink } from "@/lib/i18n/link";
import { ApiError } from "@/lib/api/client";
import { confirmPasswordReset } from "@/lib/api/auth";
import { startSession } from "@/lib/session";

export const instant = false;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  return { title: translator(normalizeLocale((await params).locale))("كلمة سر جديدة") };
}

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ token?: string; error?: string }>;
};

export default async function ResetPasswordPage({ params, searchParams }: Props) {
  const t = translator(normalizeLocale((await params).locale));
  const { token, error } = await searchParams;

  async function submit(formData: FormData) {
    "use server";
    const value = String(formData.get("token") ?? "");
    const password = String(formData.get("password") ?? "");
    try {
      const result = await confirmPasswordReset(value, password);
      await startSession(result.token);
    } catch (failure) {
      if (failure instanceof ApiError && failure.status === 400) {
        redirect("/account/reset?error=1");
      }
      throw failure;
    }
    redirect("/account");
  }

  return (
    <div className="mx-auto flex min-h-[58vh] w-full max-w-md flex-col justify-center px-4 py-10 sm:py-14">
      <h1 className="text-2xl font-semibold text-ink">{t("كلمة سر جديدة")}</h1>

      {!token ? (
        <p className="mt-4 rounded-[var(--radius-card)] border border-line bg-surface p-4 text-sm text-ink-soft">
          {t("الرابط ناقص. افتح الرابط اللي وصلك من المتجر، أو تواصل مع خدمة العملاء.")}
        </p>
      ) : (
        <form action={submit} className="mt-6 space-y-3 rounded-[var(--radius-card)] border border-line bg-surface p-5">
          <input type="hidden" name="token" value={token} />
          <label className="block text-sm">
            <span className="text-ink-soft">{t("كلمة السر الجديدة")}</span>
            <input
              name="password"
              type="password"
              required
              minLength={6}
              autoComplete="new-password"
              className="mt-1 w-full rounded-[var(--radius-card)] border border-line bg-surface px-3 py-2"
            />
          </label>
          {error ? (
            <p className="text-sm text-accent-600">{t("الرابط غير صالح أو انتهت مدته. اطلب رابط جديد.")}</p>
          ) : null}
          <button
            type="submit"
            className="w-full rounded-[var(--radius-card)] bg-brand-700 px-3 py-2 text-sm font-medium text-white hover:bg-brand-800"
          >
            {t("حفظ كلمة السر")}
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
