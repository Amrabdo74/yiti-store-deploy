import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/store/breadcrumbs";
import { DataUnavailable } from "@/components/store/data-unavailable";
import { EmptyState } from "@/components/store/empty-state";
import { ProductResults } from "@/components/store/product-results";
import { SearchCriteria } from "@/components/store/search-criteria";
import { SearchBox } from "@/components/store/search-box";
import { parseCatalogParams, type SearchParamsInput } from "@/lib/catalog-params";
import { loadStoreData } from "@/lib/catalog-load";
import { listProductsWithFacets } from "@/lib/api/products";
import { normalizeLocale } from "@/lib/i18n/config";
import { translator } from "@/lib/i18n/dictionaries";


const SECTION = "mx-auto w-full max-w-6xl px-4";

type Props = { params: Promise<{ locale: string }>; searchParams: Promise<SearchParamsInput> };

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const t = translator(normalizeLocale((await params).locale));
  const term = parseCatalogParams(await searchParams).q;
  // The old store titles this screen "بحث - <term>".
  return {
    title: term ? `${t("بحث")} - ${term}` : t("البحث"),
    robots: { index: false, follow: true },
  };
}

export default async function SearchPage({ params, searchParams }: Props) {
  const locale = normalizeLocale((await params).locale);
  const t = translator(locale);
  const filters = parseCatalogParams(await searchParams);
  const term = filters.q;
  const pathname = "/search";

  const state = term
    ? await loadStoreData("search", async ({ languageId, lang }) => {
        const listing = await listProductsWithFacets({
          lang,
          search: term,
          languageId,
          page: filters.page,
          perPage: filters.perPage,
          minPrice: filters.minPrice,
          maxPrice: filters.maxPrice,
          inStock: filters.inStock,
          brandIds: filters.brand !== undefined ? [filters.brand] : [],
          attributeValues: filters.attributes,
          view: filters.view,
          sort: filters.sort,
        });
        return { status: "ready", data: listing };
      })
    : null;

  return (
    <div className={`${SECTION} py-6 sm:py-10`}>
      <Breadcrumbs label={t("مسار التصفح")} items={[{ label: t("الرئيسية"), href: "/" }, { label: t("البحث") }]} />

      <header className="mt-5 space-y-4 border-b border-line pb-6">
        <h1 className="text-2xl font-semibold text-ink sm:text-3xl">
          {term ? `${t("بحث")} - ${term}` : t("البحث في المتجر")}
        </h1>
        <SearchBox variant="page" initialQuery={term} autoFocus />
      </header>

      <div className="mt-8">
        {!term ? (
          <EmptyState
            title={t("اكتب كلمة البحث")}
            description={t("البحث بيدور في اسم المنتج ووصفه والكود و SKU.")}
          />
        ) : state?.status === "error" || state?.status === "no-language" ? (
          <DataUnavailable section={t("البحث")} />
        ) : state?.status === "ready" ? (
          <>
            <div className="mb-6">
              <SearchCriteria term={term} inSubcategories={false} inDescriptions categories={[]} />
            </div>
            <ProductResults
              t={t}
              locale={locale}
              pathname={pathname}
              filters={filters}
              result={state.data}
              facets={state.data.facets}
              emptyTitle={`${t("مفيش نتائج لـ")} "${term}"`}
              emptyDescription={t("جرّب كلمة أقصر، أو ابحث بكود المنتج، أو تصفّح الأقسام.")}
            />
          </>
        ) : (
          <EmptyState title={t("مفيش نتائج")} description={t("جرّب كلمة تانية.")} />
        )}
      </div>
    </div>
  );
}
