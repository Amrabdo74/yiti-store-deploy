import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { translator } from "@/lib/i18n/dictionaries";
import { normalizeLocale } from "@/lib/i18n/config";
import { getSessionCustomerId } from "@/lib/session";
import { ApiError } from "@/lib/api/client";
import { getAccountProfile, saveAccountProfile } from "@/lib/api/account";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const instant = false;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  return { title: translator(normalizeLocale((await params).locale))("تعديل بيانات الحساب") };
}

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ saved?: string; error?: string }>;
};

/** The customer's own details, the ones the old store lets them change. */
export default async function EditAccountPage({ params, searchParams }: Props) {
  const t = translator(normalizeLocale((await params).locale));
  const customerId = await getSessionCustomerId();
  if (customerId === null) redirect("/account/login");
  const { saved, error } = await searchParams;

  let profile: Awaited<ReturnType<typeof getAccountProfile>> | null = null;
  try {
    profile = await getAccountProfile();
  } catch (failure) {
    if (failure instanceof ApiError && failure.status === 401) redirect("/account/login");
    throw failure;
  }
  if (!profile) redirect("/account/login");

  async function save(formData: FormData) {
    "use server";
    try {
      await saveAccountProfile({
        firstname: String(formData.get("firstname") ?? "").trim(),
        lastname: String(formData.get("lastname") ?? "").trim(),
        email: String(formData.get("email") ?? "").trim(),
        telephone: String(formData.get("telephone") ?? "").trim(),
      });
    } catch (failure) {
      if (failure instanceof ApiError) {
        redirect(`/account/edit?error=${failure.code === "email_taken" ? "email" : "1"}`);
      }
      throw failure;
    }
    redirect("/account/edit?saved=1");
  }

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-8 sm:py-10">
      <h1 className="text-2xl font-semibold text-ink">{t("تعديل بيانات الحساب")}</h1>
      <p className="mt-1 text-sm text-muted">{t("غيّر اسمك أو بريدك أو رقم هاتفك.")}</p>

      {saved ? (
        <p className="mt-4 rounded-[var(--radius-control)] border border-brand-100 bg-brand-50 px-3 py-2 text-sm text-brand-800">
          {t("تم حفظ بياناتك.")}
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="mt-4 rounded-[var(--radius-control)] border border-accent-500/40 bg-accent-100 px-3 py-2 text-sm text-accent-600">
          {error === "email" ? t("البريد ده مستخدم في حساب تاني.") : t("تعذّر الحفظ. راجع البيانات.")}
        </p>
      ) : null}

      <form action={save} className="mt-6 space-y-4 rounded-[var(--radius-card)] border border-line bg-surface p-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1.5 block text-xs font-medium text-ink-soft">{t("الاسم الأول")}</span>
            <Input name="firstname" defaultValue={profile.firstname} required maxLength={32} />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-xs font-medium text-ink-soft">{t("اسم العائلة")}</span>
            <Input name="lastname" defaultValue={profile.lastname} required maxLength={32} />
          </label>
        </div>
        <label className="block">
          <span className="mb-1.5 block text-xs font-medium text-ink-soft">{t("البريد الإلكتروني")}</span>
          <Input name="email" type="email" defaultValue={profile.email} required />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-xs font-medium text-ink-soft">{t("رقم الهاتف")}</span>
          <Input name="telephone" type="tel" defaultValue={profile.telephone} required />
        </label>
        <Button type="submit" size="lg" className="w-full">
          {t("حفظ التعديلات")}
        </Button>
      </form>
    </div>
  );
}
