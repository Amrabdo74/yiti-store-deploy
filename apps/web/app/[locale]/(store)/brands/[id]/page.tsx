import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Breadcrumbs } from "@/components/store/breadcrumbs";
import { DataUnavailable } from "@/components/store/data-unavailable";
import { EmptyState } from "@/components/store/empty-state";
import { ProductResults } from "@/components/store/product-results";
import { Skeleton } from "@/components/ui/skeleton";
import { listManufacturers } from "@/lib/api/manufacturers";
import { listProducts } from "@/lib/api/products";
import { loadStoreData, type LoadState } from "@/lib/catalog-load";
import { parseCatalogParams, type SearchParamsInput } from "@/lib/catalog-params";
import { normalizeLocale } from "@/lib/i18n/config";
import { translator, type Translate } from "@/lib/i18n/dictionaries";
import { canonicalFor } from "@/lib/seo";
import { productImageUrl } from "@/lib/images";
import type { ManufacturerSummary, Paginated, ProductCard } from "@yiti/shared";

const SECTION = "mx-auto w-full max-w-6xl px-4";


type Props = {
  params: Promise<{ locale: string; id: string }>;
  searchParams: Promise<SearchParamsInput>;
};

/**
 * One brand's own page, the old store's `product/manufacturer/info`: the brand's
 * name is the heading and its products sit under it, with the same filters and
 * sorting as the rest of the catalogue. The old screen also printed the brand's
 * image and description; ours prints the image when the brand has one.
 *
 * The listing itself is the same request the products page makes, narrowed by
 * `manufacturerId`, so a brand cannot drift from the rest of the catalogue.
 */
async function loadBrand(id: number, lang: string): Promise<ManufacturerSummary | null> {
  const brands = await listManufacturers(lang);
  return brands.find((brand) => brand.id === id) ?? null;
}

export async function generateMetadata({ params }: Pick<Props, "params">): Promise<Metadata> {
  const { id: rawId, locale: rawLocale } = await params;
  const locale = normalizeLocale(rawLocale);
  const id = Number(rawId);
  if (!Number.isSafeInteger(id) || id <= 0) return { title: translator(locale)("العلامات التجارية") };
  const state = await loadStoreData<ManufacturerSummary | null>("brand", async ({ lang }) => ({
    status: "ready",
    data: await loadBrand(id, lang),
  }));
  const brand = state.status === "ready" ? state.data : null;
  // A brand the store does not have is a 404, decided here so the status is set
  // before the body streams: a not-found thrown while the page renders arrives
  // after the shell has flushed, and the response then says 200.
  if (state.status === "ready" && brand === null) notFound();
  return {
    title: brand ? brand.name : translator(locale)("العلامات التجارية"),
    alternates: { canonical: canonicalFor(locale, `/brands/${id}`) },
  };
}

export default async function BrandPage({ params, searchParams }: Props) {
  const { id: rawId, locale: rawLocale } = await params;
  const locale = normalizeLocale(rawLocale);
  const t = translator(locale);
  const id = Number(rawId);
  if (!Number.isSafeInteger(id) || id <= 0) notFound();
  const filters = { ...parseCatalogParams(await searchParams), brand: id };
  const pathname = `/brands/${id}`;

  const brandState = await loadStoreData<ManufacturerSummary | null>("brand", async ({ lang }) => ({
    status: "ready",
    data: await loadBrand(id, lang),
  }));
  const brand = brandState.status === "ready" ? brandState.data : null;
  // A brand the store does not have is the same as a page that does not exist.
  if (brandState.status === "ready" && brand === null) notFound();

  return (
    <div className={`${SECTION} py-6 sm:py-10`}>
      <Breadcrumbs
        label={t("مسار التصفح")}
        items={[
          { label: t("الرئيسية"), href: "/" },
          { label: t("العلامات التجارية"), href: "/brands" },
          { label: brand?.name ?? t("العلامات التجارية") },
        ]}
      />

      <header className="mt-5 flex items-center gap-4 border-b border-line pb-6">
        {brand && productImageUrl(brand.image) ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={productImageUrl(brand.image)!}
            alt={brand.name}
            className="h-14 w-14 rounded-[var(--radius-card)] border border-line bg-surface object-contain p-1"
          />
        ) : null}
        <div className="space-y-2">
          <h1 className="text-2xl font-semibold text-ink sm:text-3xl">{brand?.name ?? t("العلامات التجارية")}</h1>
          <p className="text-sm text-muted">{t("منتجات العلامة التجارية")}</p>
        </div>
      </header>

      <div className="mt-8">
        <Suspense fallback={<ResultsSkeleton />}>
          <BrandResults id={id} filters={filters} pathname={pathname} locale={locale} t={t} />
        </Suspense>
      </div>
    </div>
  );
}

async function BrandResults({
  id,
  filters,
  pathname,
  locale,
  t,
}: {
  id: number;
  filters: ReturnType<typeof parseCatalogParams> & { brand: number };
  pathname: string;
  locale: string;
  t: Translate;
}) {
  const state = await loadStoreData<Paginated<ProductCard>>("products", async ({ languageId, lang }) => {
    const listing = await listProducts({
      lang,
      languageId,
      page: filters.page,
      perPage: filters.perPage,
      minPrice: filters.minPrice,
      maxPrice: filters.maxPrice,
      inStock: filters.inStock,
      manufacturerId: id,
      sort: filters.sort,
    });
    return { status: "ready", data: listing };
  });

  if (state.status === "error" || state.status === "no-language") {
    return <DataUnavailable section={t("منتجات العلامة التجارية")} />;
  }
  if (state.status !== "ready") {
    return <EmptyState title={t("مفيش منتجات للعلامة دي")} description={t("العلامة دي ملهاش منتجات مفعّلة لحد الآن.")} />;
  }
  return (
    <ProductResults
      t={t}
      locale={locale}
      pathname={pathname}
      filters={filters}
      result={state.data}
      emptyTitle={t("مفيش منتجات للعلامة دي")}
      emptyDescription={t("العلامة دي ملهاش منتجات مفعّلة لحد الآن.")}
    />
  );
}

function ResultsSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
      {Array.from({ length: 8 }, (_, index) => (
        <Skeleton key={index} className="h-64 rounded-[var(--radius-card)]" />
      ))}
    </div>
  );
}
