import type { Metadata } from "next";
import { LocaleLink } from "@/lib/i18n/link";
import { DataUnavailable } from "@/components/store/data-unavailable";
import { EmptyState } from "@/components/store/empty-state";
import { loadStoreData } from "@/lib/catalog-load";
import { listStores, type StoreListing } from "@/lib/api/stores";
import { productImageUrl } from "@/lib/images";
import { normalizeLocale } from "@/lib/i18n/config";
import { translator } from "@/lib/i18n/dictionaries";
import { canonicalFor } from "@/lib/seo";

const SECTION = "mx-auto w-full max-w-6xl px-4";

/** Reads the shop table per request, so the route renders on demand. */
export const instant = false;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const t = translator(normalizeLocale((await params).locale));
  return {
    title: t("المتاجر"),
    description: t("كل المتاجر اللي بتبيع على يتي."),
    alternates: { canonical: canonicalFor(normalizeLocale((await params).locale), "/stores") },
  };
}

/** Every published shop, the same list the old store's SHOW STORES menu opened. */
export default async function StoresPage({ params }: { params: Promise<{ locale: string }> }) {
  const t = translator(normalizeLocale((await params).locale));

  const state = await loadStoreData<{ items: StoreListing[]; total: number }>("stores", async () => {
    const stores = await listStores({ perPage: 48 });
    return stores.items.length > 0 ? { status: "ready", data: stores } : { status: "empty" };
  });

  if (state.status === "no-language") {
    return (
      <div className={`${SECTION} py-16`}>
        <EmptyState title="مفيش لغة مفعّلة" description="جدول oc_language مفيهوش لغة بحالة مفعّلة." />
      </div>
    );
  }
  if (state.status === "error") {
    return (
      <div className={`${SECTION} py-16`}>
        <DataUnavailable section={t("المتاجر")} />
      </div>
    );
  }
  if (state.status === "empty") {
    return (
      <div className={`${SECTION} py-16`}>
        <EmptyState title={t("مفيش متاجر منشورة")} description={t("المتاجر بتظهر هنا بعد ما إدارة يتي تعتمدها.")} />
      </div>
    );
  }

  const { items, total } = state.data;

  return (
    <div className={`${SECTION} py-6 sm:py-10`}>
      <header className="border-b border-line pb-6">
        <h1 className="text-2xl font-semibold text-ink sm:text-3xl">{t("المتاجر")}</h1>
        <p className="mt-2 text-sm text-muted">
          {total.toLocaleString("en-OM")} {t("متجر بيبيع على يتي")}
        </p>
      </header>

      <ul className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((store) => {
          const logo = productImageUrl(store.logo);
          return (
            <li key={store.id}>
              <LocaleLink
                href={`/store/${store.id}`}
                className="flex items-center gap-4 rounded-[var(--radius-card)] border border-line bg-surface p-4 transition-colors hover:border-brand-200 hover:bg-brand-50"
              >
                <span className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-full border border-line bg-canvas">
                  {logo ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={logo} alt={`شعار ${store.name}`} className="size-full object-cover" />
                  ) : (
                    <span className="text-lg font-semibold text-brand-800">{store.name.slice(0, 1)}</span>
                  )}
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-base font-semibold text-ink">{store.name}</span>
                  <span className="mt-0.5 block truncate text-xs text-muted">
                    {[store.city, store.area, store.country].filter(Boolean).join(" · ")}
                  </span>
                </span>
              </LocaleLink>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
