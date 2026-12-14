import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { requestAccountDeletion } from "@/lib/api/account";
import { authToken, getSessionCustomerId } from "@/lib/session";
import { normalizeLocale } from "@/lib/i18n/config";
import { translator } from "@/lib/i18n/dictionaries";

export const metadata: Metadata = { title: "حذف الحساب" };
export const instant = false;

type Props = { params: Promise<{ locale: string }> };

/**
 * حذف الحساب, the old `extension/module/delaccount` page
 * (`catalog/view/theme/default/template/extension/module/delaccount.twig`): breadcrumbs, the heading, the module's
 * own description and one form carrying a red حذف button and رجوع.
 *
 * Submitting it deletes nothing. The old controller writes a 40-character code into the customer's own row, mails
 * them a confirmation link and sends them back to their account page; the deletion only happens when that link is
 * opened. This page does the same, and the mail is behind a flag that is off unless the store turns it on.
 */
export default async function DeleteAccountPage({ params }: Props) {
  const locale = normalizeLocale((await params).locale);
  const t = translator(locale);
  const customerId = await getSessionCustomerId();
  if (customerId === null) redirect(`/${locale}/account/login?next=${encodeURIComponent("/account/delete")}`);

  async function ask(formData: FormData) {
    "use server";
    void formData;
    const token = await authToken();
    if (!token) redirect(`/${locale}/account/login`);
    try {
      await requestAccountDeletion();
    } catch (failure) {
      if (failure instanceof ApiError && failure.status === 401) redirect(`/${locale}/account/login`);
      redirect(`/${locale}/account/delete?error=1`);
    }
    // Outside the try: redirect() throws, and a caught redirect hides a request that went through.
    redirect(`/${locale}/account?deletion=requested`);
  }

  return (
    <div className="space-y-4">
      <nav className="flex flex-wrap items-center gap-x-2 text-xs text-muted">
        <Link href={`/${locale}`} className="hover:text-brand-800">
          {t("الرئيسية")}
        </Link>
        <span>/</span>
        <Link href={`/${locale}/account`} className="hover:text-brand-800">
          {t("حسابي")}
        </Link>
        <span>/</span>
        <span className="text-ink">{t("حذف الحساب")}</span>
      </nav>

      <h1 className="text-2xl font-semibold text-ink sm:text-3xl">{t("حذف الحساب")}</h1>

      <p className="max-w-2xl text-sm leading-7 text-ink-soft">
        {t(
          "لو أكدت الحذف، هيتبعت لك رابط على بريدك الإلكتروني، ولما تفتحه هيتحذف حسابك وكل بياناته (العناوين، المفضلة، النقاط، السلة، المرتجعات). طلباتك وتقييماتك هتفضل زي ما هي.",
        )}
      </p>

      <form action={ask} className="flex items-center gap-3 pt-2">
        <button type="submit" className="rounded-[var(--radius-control)] bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700">
          {t("حذف")}
        </button>
        <Link
          href={`/${locale}/account`}
          className="rounded-[var(--radius-control)] border border-line px-4 py-2 text-sm font-medium text-ink-soft hover:border-brand-200"
        >
          {t("رجوع")}
        </Link>
      </form>
    </div>
  );
}
