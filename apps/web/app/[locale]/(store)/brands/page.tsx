import type { Metadata } from "next";
import { translator, type Translate } from "@/lib/i18n/dictionaries";
import { normalizeLocale } from "@/lib/i18n/config";
import { LocaleLink } from "@/lib/i18n/link";
import { Suspense } from "react";
import { Breadcrumbs } from "@/components/store/breadcrumbs";
import { DataUnavailable } from "@/components/store/data-unavailable";
import { EmptyState } from "@/components/store/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { loadStoreData, type LoadState } from "@/lib/catalog-load";
import type { ManufacturerSummary } from "@yiti/shared";
import { listManufacturers } from "@/lib/api/manufacturers";

export const metadata: Metadata = { title: "Find Your Favorite Brand" };

export default async function BrandsPage({ params }: { params: Promise<{ locale: string }> }) {
  const t = translator(normalizeLocale((await params).locale));
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:py-10">
      <Breadcrumbs items={[{ label: t("الرئيسية"), href: "/" }, { label: "Brands" }]} />
      <header className="mt-5 space-y-2 border-b border-line pb-6">
        <h1 className="text-2xl font-semibold text-ink sm:text-3xl">Find Your Favorite Brand</h1>
        <p className="text-sm text-muted">{t("كل الماركات المسجّلة في المتجر.")}</p>
      </header>

      <div className="mt-8">
        <Suspense fallback={<BrandsSkeleton />}>
          <BrandsSection t={t} />
        </Suspense>
      </div>
    </div>
  );
}

async function BrandsSection({ t }: { t: Translate }) {
  const state = await loadStoreData<ManufacturerSummary[]>(
    "brands",
    async ({ lang }): Promise<LoadState<ManufacturerSummary[]>> => {
      const brands = await listManufacturers(lang);
      return { status: "ready", data: brands };
    },
  );

  const brands = state.status === "ready" ? state.data : null;

  return (
    <>
        {brands === null ? (
          <DataUnavailable section={t("الماركات")} />
        ) : brands.length === 0 ? (
          <EmptyState title={t("مفيش ماركات")} description={t("جدول الماركات فاضي في الداتابيز.")} />
        ) : (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {brands.map((brand) => (
              <li key={brand.id}>
                <LocaleLink
                  href={`/products?brand=${brand.id}`}
                  className="flex h-full items-center justify-center rounded-[var(--radius-card)] border border-line bg-surface px-4 py-6 text-center text-sm font-medium text-ink-soft transition-colors hover:border-brand-200 hover:bg-brand-50 hover:text-brand-800"
                >
                  {brand.name}
                </LocaleLink>
              </li>
            ))}
          </ul>
        )}
    </>
  );
}

function BrandsSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
      {Array.from({ length: 8 }, (_, index) => (
        <Skeleton key={index} className="h-16 rounded-[var(--radius-card)]" />
      ))}
    </div>
  );
}
