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
import { canonicalFor } from "@/lib/seo";

/** The old store's own wording for this screen. */
export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const locale = normalizeLocale((await params).locale);
  const t = translator(locale);
  return { title: t("العلامات التجارية"), alternates: { canonical: canonicalFor(locale, "/brands") } };
}

export default async function BrandsPage({ params }: { params: Promise<{ locale: string }> }) {
  const t = translator(normalizeLocale((await params).locale));
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:py-10">
      <Breadcrumbs items={[{ label: t("الرئيسية"), href: "/" }, { label: t("العلامات التجارية") }]} />
      <header className="mt-5 space-y-2 border-b border-line pb-6">
        <h1 className="text-2xl font-semibold text-ink sm:text-3xl">{t("العلامات التجارية")}</h1>
        <p className="text-sm text-muted">{t("ابحث عن العلامة التجارية المفضلة لك")}</p>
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
          <DataUnavailable section={t("العلامات التجارية")} />
        ) : brands.length === 0 ? (
          <EmptyState title={t("مفيش ماركات")} description={t("جدول الماركات فاضي في الداتابيز.")} />
        ) : (
          <BrandList brands={brands} t={t} />
        )}
    </>
  );
}

/** First letter a brand is filed under: digits share one group, like the old index. */
function groupKey(name: string): string {
  const first = name.trim().charAt(0).toUpperCase();
  if (!first) return "#";
  if (/[0-9]/.test(first)) return "0 - 9";
  // Punctuation and symbols (a brand stored as ".Panasonic") get one shared
  // group instead of a heading that is a bare dot.
  if (!/[\p{L}]/u.test(first)) return "#";
  return first;
}

/**
 * The brands page as the old store has it: an index of letters at the top and
 * the brands filed under them, so a long list stays navigable.
 */
function BrandList({ brands, t }: { brands: ManufacturerSummary[]; t: Translate }) {
  const groups = new Map<string, ManufacturerSummary[]>();
  for (const brand of brands) {
    const key = groupKey(brand.name);
    const bucket = groups.get(key);
    if (bucket) bucket.push(brand);
    else groups.set(key, [brand]);
  }
  const order = [...groups.keys()].sort((a, b) => {
    if (a === "0 - 9") return -1;
    if (b === "0 - 9") return 1;
    return a.localeCompare(b);
  });

  return (
    <div className="space-y-8">
      <nav aria-label={t("فهرس الماركات")} className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm">
        <span className="font-semibold text-ink">{t("فهرس العلامات التجارية:")}</span>
        {order.map((key) => (
          <a key={key} href={`#${encodeURIComponent(key)}`} className="text-ink-soft hover:text-brand-800">
            {key}
          </a>
        ))}
      </nav>

      {order.map((key) => (
        <section key={key} id={key} className="scroll-mt-24">
          <h2 className="mb-3 text-sm font-semibold text-ink">{key}</h2>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {groups.get(key)!.map((brand) => (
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
        </section>
      ))}
    </div>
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
