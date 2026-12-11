import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/store/breadcrumbs";
import { DataUnavailable } from "@/components/store/data-unavailable";
import { EmptyState } from "@/components/store/empty-state";
import { ProductResults } from "@/components/store/product-results";
import { parseCatalogParams, type SearchParamsInput } from "@/lib/catalog-params";
import { loadStoreData } from "@/lib/catalog-load";
import { listProducts } from "@/lib/api/products";
import { normalizeLocale } from "@/lib/i18n/config";
import { translator } from "@/lib/i18n/dictionaries";
import { canonicalFor } from "@/lib/seo";


const SECTION = "mx-auto w-full max-w-6xl px-4";

type Props = { params: Promise<{ locale: string }>; searchParams: Promise<SearchParamsInput> };

export async function generateMetadata({ params }: Pick<Props, "params">): Promise<Metadata> {
  const locale = normalizeLocale((await params).locale);
  const t = translator(locale);
  return {
    title: t("جميع المنتجات"),
    alternates: { canonical: canonicalFor(locale, "/products") },
    description: t("كل منتجات المتجر، مع الفلترة بالسعر والتوفر والترتيب."),
  };
}

export default async function ProductsPage({ params, searchParams }: Props) {
  const locale = normalizeLocale((await params).locale);
  const t = translator(locale);
  const filters = parseCatalogParams(await searchParams);
  const pathname = "/products";

  const state = await loadStoreData("products", async ({ languageId, lang }) => {
    const listing = await listProducts({
          lang,
      languageId,
      page: filters.page,
      perPage: filters.perPage,
      minPrice: filters.minPrice,
      maxPrice: filters.maxPrice,
      inStock: filters.inStock,
      manufacturerId: filters.brand,
      sort: filters.sort,
    });
    return { status: "ready", data: listing };
  });

  return (
    <div className={`${SECTION} py-6 sm:py-10`}>
      <Breadcrumbs label={t("مسار التصفح")} items={[{ label: t("الرئيسية"), href: "/" }, { label: t("جميع المنتجات") }]} />

      <header className="mt-5 space-y-2 border-b border-line pb-6">
        <h1 className="text-2xl font-semibold text-ink sm:text-3xl">{t("جميع المنتجات")}</h1>
        <p className="text-sm text-muted">{t("كل منتجات المتجر، مع الفلترة بالسعر والتوفر والترتيب.")}</p>
      </header>

      <div className="mt-8">
        {state.status === "error" || state.status === "no-language" ? (
          <DataUnavailable section={t("المنتجات")} />
        ) : state.status === "ready" ? (
          <ProductResults
            t={t}
            locale={locale}
            pathname={pathname}
            filters={filters}
            result={state.data}
            emptyTitle={t("مفيش منتجات مطابقة")}
            emptyDescription={t("جرّب توسّع نطاق السعر أو تشيل فلتر التوفر.")}
          />
        ) : (
          <EmptyState title={t("مفيش منتجات مطابقة")} description={t("المتجر مفيهوش منتجات مفعّلة لحد الآن.")} />
        )}
      </div>
    </div>
  );
}
