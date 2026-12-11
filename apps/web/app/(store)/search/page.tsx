import type { Metadata } from "next";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Breadcrumbs } from "@/components/store/breadcrumbs";
import { DataUnavailable } from "@/components/store/data-unavailable";
import { EmptyState } from "@/components/store/empty-state";
import { ProductResults } from "@/components/store/product-results";
import { parseCatalogParams, type SearchParamsInput } from "@/lib/catalog-params";
import { loadStoreData } from "@/lib/catalog-load";
import { searchProducts } from "@/lib/api/products";

const SECTION = "mx-auto w-full max-w-6xl px-4";

export const metadata: Metadata = {
  title: "البحث",
  robots: { index: false, follow: true },
};

type Props = { searchParams: Promise<SearchParamsInput> };

export default async function SearchPage({ searchParams }: Props) {
  const filters = parseCatalogParams(await searchParams);
  const term = filters.q;
  const pathname = "/search";

  const state = term
    ? await loadStoreData("search", async ({ languageId }) => {
        const listing = await searchProducts({
          term,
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
      })
    : null;

  return (
    <div className={`${SECTION} py-6 sm:py-10`}>
      <Breadcrumbs items={[{ label: "الرئيسية", href: "/" }, { label: "البحث" }]} />

      <header className="mt-5 space-y-4 border-b border-line pb-6">
        <h1 className="text-2xl font-semibold text-ink sm:text-3xl">البحث في المتجر</h1>
        <form action="/search" method="get" className="flex w-full max-w-xl gap-2">
          <Input
            type="search"
            name="q"
            defaultValue={term}
            placeholder="اكتب اسم المنتج أو الكود…"
            aria-label="كلمة البحث"
            autoFocus
          />
          <Button type="submit" className="shrink-0">
            بحث
          </Button>
        </form>
      </header>

      <div className="mt-8">
        {!term ? (
          <EmptyState
            title="اكتب كلمة البحث"
            description="البحث بيدور في اسم المنتج ووصفه والكود و SKU."
          />
        ) : state?.status === "error" || state?.status === "no-language" ? (
          <DataUnavailable section="البحث" />
        ) : state?.status === "ready" ? (
          <ProductResults
            pathname={pathname}
            filters={filters}
            result={state.data}
            emptyTitle={`مفيش نتائج لـ "${term}"`}
            emptyDescription="جرّب كلمة أقصر، أو ابحث بكود المنتج، أو تصفّح الأقسام."
          />
        ) : (
          <EmptyState title="مفيش نتائج" description="جرّب كلمة تانية." />
        )}
      </div>
    </div>
  );
}
