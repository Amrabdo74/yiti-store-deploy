import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/store/breadcrumbs";
import { DataUnavailable } from "@/components/store/data-unavailable";
import { EmptyState } from "@/components/store/empty-state";
import { ProductResults } from "@/components/store/product-results";
import { parseCatalogParams, type SearchParamsInput } from "@/lib/catalog-params";
import { loadStoreData } from "@/lib/catalog-load";
import { listProducts } from "@/lib/api/products";

const SECTION = "mx-auto w-full max-w-6xl px-4";

export const metadata: Metadata = {
  title: "كل المنتجات",
  description: "كل منتجات المتجر، مع الفلترة بالسعر والتوفر والترتيب.",
};

type Props = { searchParams: Promise<SearchParamsInput> };

export default async function ProductsPage({ searchParams }: Props) {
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
      <Breadcrumbs items={[{ label: "الرئيسية", href: "/" }, { label: "كل المنتجات" }]} />

      <header className="mt-5 space-y-2 border-b border-line pb-6">
        <h1 className="text-2xl font-semibold text-ink sm:text-3xl">كل المنتجات</h1>
        <p className="text-sm text-muted">كل المنتجات المنشورة في المتجر، بفلترة وترتيب.</p>
      </header>

      <div className="mt-8">
        {state.status === "error" || state.status === "no-language" ? (
          <DataUnavailable section="المنتجات" />
        ) : state.status === "ready" ? (
          <ProductResults
            pathname={pathname}
            filters={filters}
            result={state.data}
            emptyTitle="مفيش منتجات مطابقة"
            emptyDescription="جرّب توسّع نطاق السعر أو تشيل فلتر التوفر."
          />
        ) : (
          <EmptyState title="مفيش منتجات منشورة" description="المتجر مفيهوش منتجات مفعّلة لحد الآن." />
        )}
      </div>
    </div>
  );
}
