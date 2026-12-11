import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { translator } from "@/lib/i18n/dictionaries";
import { normalizeLocale } from "@/lib/i18n/config";
import { getSessionCustomerId } from "@/lib/session";
import { ApiError } from "@/lib/api/client";
import { changeAccountPassword } from "@/lib/api/account";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const instant = false;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  return { title: translator(normalizeLocale((await params).locale))("تغيير كلمة السر") };
}

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ saved?: string; error?: string }>;
};

/** Changing the password asks for the current one first, like the old store. */
export default async function PasswordPage({ params, searchParams }: Props) {
  const t = translator(normalizeLocale((await params).locale));
  const customerId = await getSessionCustomerId();
  if (customerId === null) redirect("/account/login");
  const { saved, error } = await searchParams;

  async function save(formData: FormData) {
    "use server";
    const currentPassword = String(formData.get("currentPassword") ?? "");
    const newPassword = String(formData.get("newPassword") ?? "");
    const confirm = String(formData.get("confirm") ?? "");
    if (newPassword !== confirm) redirect("/account/password?error=mismatch");
    if (newPassword.length < 6) redirect("/account/password?error=short");
    try {
      await changeAccountPassword({ currentPassword, newPassword });
    } catch (failure) {
      if (failure instanceof ApiError) {
        redirect(`/account/password?error=${failure.code === "bad_password" ? "current" : "1"}`);
      }
      throw failure;
    }
    redirect("/account/password?saved=1");
  }

  const message =
    error === "current"
      ? t("كلمة السر الحالية غلط.")
      : error === "mismatch"
        ? t("كلمة السر الجديدة وتأكيدها مش زي بعض.")
        : error === "short"
          ? t("كلمة السر الجديدة لازم تكون ٦ حروف على الأقل.")
          : error
            ? t("تعذّر الحفظ. جرّب تاني.")
            : null;

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-8 sm:py-10">
      <h1 className="text-2xl font-semibold text-ink">{t("تغيير كلمة السر")}</h1>
      <p className="mt-1 text-sm text-muted">{t("اكتب كلمة السر الحالية وبعدها الجديدة.")}</p>

      {saved ? (
        <p className="mt-4 rounded-[var(--radius-control)] border border-brand-100 bg-brand-50 px-3 py-2 text-sm text-brand-800">
          {t("تم تغيير كلمة السر.")}
        </p>
      ) : null}
      {message ? (
        <p role="alert" className="mt-4 rounded-[var(--radius-control)] border border-accent-500/40 bg-accent-100 px-3 py-2 text-sm text-accent-600">
          {message}
        </p>
      ) : null}

      <form action={save} className="mt-6 space-y-4 rounded-[var(--radius-card)] border border-line bg-surface p-5">
        <label className="block">
          <span className="mb-1.5 block text-xs font-medium text-ink-soft">{t("كلمة السر الحالية")}</span>
          <Input name="currentPassword" type="password" autoComplete="current-password" required />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-xs font-medium text-ink-soft">{t("كلمة السر الجديدة")}</span>
          <Input name="newPassword" type="password" autoComplete="new-password" required minLength={6} />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-xs font-medium text-ink-soft">{t("تأكيد كلمة السر الجديدة")}</span>
          <Input name="confirm" type="password" autoComplete="new-password" required minLength={6} />
        </label>
        <Button type="submit" size="lg" className="w-full">
          {t("حفظ كلمة السر")}
        </Button>
      </form>
    </div>
  );
}
