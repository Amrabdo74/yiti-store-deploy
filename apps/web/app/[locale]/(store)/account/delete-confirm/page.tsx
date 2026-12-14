import type { Metadata } from "next";
import Link from "next/link";
import { ApiError } from "@/lib/api/client";
import { confirmAccountDeletion } from "@/lib/api/account";
import { normalizeLocale } from "@/lib/i18n/config";
import { translator } from "@/lib/i18n/dictionaries";

export const metadata: Metadata = { title: "تأكيد حذف الحساب" };
export const instant = false;

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ code?: string }>;
};

/**
 * The link the customer is mailed, the old `delaccount/confirm`: it looks the customer up by the code in their own
 * row, deletes what the old module deletes, and lands them on the login page. A code that names nobody — used,
 * wrong, or never issued — stops with an error and deletes nothing.
 */
export default async function DeleteAccountConfirmPage({ params, searchParams }: Props) {
  const locale = normalizeLocale((await params).locale);
  const t = translator(locale);
  const { code } = await searchParams;

  let deleted = false;
  let failed = false;
  if (code) {
    try {
      const result = await confirmAccountDeletion(code);
      deleted = result.deleted;
    } catch (failure) {
      failed = failure instanceof ApiError;
    }
  } else {
    failed = true;
  }

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-12 sm:py-16">
      <h1 className="text-2xl font-semibold text-ink sm:text-3xl">
        {deleted ? t("تم حذف حسابك") : t("الرابط مش صحيح")}
      </h1>
      <p className="mt-4 text-sm leading-7 text-ink-soft">
        {deleted
          ? t("اتحذف حسابك وكل بياناته. لو حابب ترجع تاني تقدر تعمل حساب جديد في أي وقت.")
          : failed
            ? t("الرابط ده مش صحيح أو اتستخدم قبل كده، ومفيش أي حاجة اتغيرت في حسابك.")
            : t("مفيش رابط للتأكيد.")}
      </p>
      <div className="mt-6">
        <Link
          href={deleted ? `/${locale}/account/login` : `/${locale}/account`}
          className="rounded-[var(--radius-control)] border border-line px-4 py-2 text-sm font-medium text-ink-soft hover:border-brand-200"
        >
          {deleted ? t("تسجيل الدخول") : t("رجوع لحسابي")}
        </Link>
      </div>
    </div>
  );
}
