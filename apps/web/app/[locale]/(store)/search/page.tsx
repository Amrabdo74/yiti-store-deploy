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
import { getCategoryTree } from "@/lib/api/categories";
import type { CategoryNode } from "@yiti/shared";
import { normalizeLocale } from "@/lib/i18n/config";
import { translator } from "@/lib/i18n/dictionaries";


const SECTION = "mx-auto w-full max-w-6xl px-4";

/** The category picker lists every category by name, parents included. */
function flatten(nodes: CategoryNode[], depth = 0): { id: number; name: string }[] {
  return nodes.flatMap((node) => [
    { id: node.id, name: `${"— ".repeat(depth)}${node.name}` },
    ...flatten(node.children, depth + 1),
  ]);
}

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
  const raw = await searchParams;
  const filters = parseCatalogParams(raw);
  const term = filters.q;
  const pathname = "/search";
  // The old store's search box carries a category and two switches beside the
  // term, and they reach the results: which category, whether its children count
  // too, and whether descriptions are searched at all.
  const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);
  const categoryRaw = Number(first(raw.category));
  const categoryId = Number.isSafeInteger(categoryRaw) && categoryRaw > 0 ? categoryRaw : undefined;
  const inSubcategories = first(raw.subcats) === "1";
  const inDescriptions = first(raw.desc) === "1";

  const state = term
    ? await loadStoreData("search", async ({ languageId, lang }) => {
        const listing = await listProductsWithFacets({
          lang,
          search: term,
          searchInDescription: inDescriptions,
          // A category narrows to its own products; ticking «الأقسام الفرعية»
          // widens it to the whole subtree, the way the old store does.
          categoryId: inSubcategories ? undefined : categoryId,
          subcategoryId: inSubcategories ? categoryId : undefined,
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
        const tree = await getCategoryTree({ languageId, lang });
        return { status: "ready", data: { listing, categories: flatten(tree) } };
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
            description={t("البحث بيدور في اسم المنتج والكود و SKU. علّم على «ابحث في الوصف» لو عايز يبص جوه الوصف كمان.")}
          />
        ) : state?.status === "error" || state?.status === "no-language" ? (
          <DataUnavailable section={t("البحث")} />
        ) : state?.status === "ready" ? (
          <>
            <div className="mb-6">
              <SearchCriteria
                term={term}
                categoryId={categoryId}
                inSubcategories={inSubcategories}
                inDescriptions={inDescriptions}
                categories={state.data.categories}
              />
            </div>
            <ProductResults
              t={t}
              locale={locale}
              pathname={pathname}
              filters={filters}
              result={state.data.listing}
              facets={state.data.listing.facets}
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
