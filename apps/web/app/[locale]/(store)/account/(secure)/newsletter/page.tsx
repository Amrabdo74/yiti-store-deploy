import type { Metadata } from "next";
import { EmptyState } from "@/components/store/empty-state";
import { DataUnavailable } from "@/components/store/data-unavailable";
import { getAccountHistory } from "@/lib/api/account";
import { translator } from "@/lib/i18n/dictionaries";
import { getLocale, getT } from "@/lib/i18n/server";
import { logFailure } from "@/lib/log";

export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  return { title: translator(await getLocale())("إعدادات النشرة") };
}

/**
 * The newsletter switch, as the old store's account page shows it: whether this
 * address is subscribed, and where it can be changed.
 */
export default async function NewsletterPage() {
  const t = await getT();

  let state: Awaited<ReturnType<typeof getAccountHistory>>["newsletter"] | null = null;
  try {
    state = (await getAccountHistory()).newsletter;
  } catch (error) {
    logFailure("account:newsletter", error);
    return <DataUnavailable section={t("إعدادات النشرة")} />;
  }

  return (
    <div className="space-y-6">
      <header className="border-b border-line pb-4">
        <h1 className="text-2xl font-semibold text-ink">{t("إعدادات النشرة")}</h1>
      </header>
      {!state.available ? (
        <EmptyState title={t("مفيش بيانات")} description={t("حقل النشرة مش موجود في قاعدة البيانات لحد الآن.")} />
      ) : (
        <p className="text-sm text-ink-soft">
          {state.subscribed ? t("إنت مشترك في النشرة البريدية.") : t("إنت مش مشترك في النشرة البريدية.")}
        </p>
      )}
    </div>
  );
}
