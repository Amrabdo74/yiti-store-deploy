import { EmptyState } from "./empty-state";
import { FilterPanel } from "./filter-panel";
import { Pagination } from "./pagination";
import { PerPageSelect } from "./per-page-select";
import { ProductGrid } from "./product-grid";
import { ProductList } from "./product-list";
import { ViewToggle } from "./view-toggle";
import { SortSelect } from "./sort-select";
import type { Translate } from "@/lib/i18n/dictionaries";
import type { CatalogFilters } from "@/lib/catalog-params";
import type { Paginated, ProductCard } from "@yiti/shared";
import type { ProductFacets } from "@/lib/api/products";

/**
 * The listing shell shared by the category, all-products and search screens:
 * a filter column on desktop, a collapsible filter panel on mobile, the sort
 * control, the grid and the page links.
 */
export function ProductResults({
  pathname,
  filters,
  result,
  emptyTitle,
  emptyDescription,
  t,
  locale,
  showFilters = true,
  facets,
}: {
  pathname: string;
  filters: CatalogFilters;
  result: Paginated<ProductCard>;
  emptyTitle: string;
  emptyDescription: string;
  t: Translate;
  /** The page's language, for prices. */
  locale: string;
  showFilters?: boolean;
  /** Counts per filter, from the same request as the page of products. */
  facets?: ProductFacets;
}) {
  const count = result.total;

  return (
    <div className={showFilters ? "grid gap-8 lg:grid-cols-[240px_1fr]" : undefined}>
      {showFilters ? (
        <>
          <details className="rounded-[var(--radius-card)] border border-line bg-surface p-4 lg:hidden">
            <summary className="cursor-pointer select-none text-sm font-semibold text-ink">
              {t("الفلاتر")}
            </summary>
            <div className="pt-4">
              <FilterPanel pathname={pathname} filters={filters} idPrefix="mobile" facets={facets} />
            </div>
          </details>

          <aside className="hidden lg:block">
            <div className="sticky top-24 rounded-[var(--radius-card)] border border-line bg-surface p-5">
              <FilterPanel pathname={pathname} filters={filters} idPrefix="desktop" facets={facets} />
            </div>
          </aside>
        </>
      ) : null}

      <div className="min-w-0 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
          <p className="text-sm text-muted">
            {count > 0 ? (
              <>
                <span className="font-medium text-ink">{count.toLocaleString("en-OM")}</span> {t("منتج")}
                {result.totalPages > 1 ? ` · ${t("صفحة")} ${result.page} / ${result.totalPages}` : null}
              </>
            ) : (
              t("مفيش نتائج")
            )}
          </p>
          <div className="flex flex-wrap items-center gap-4">
            <ViewToggle pathname={pathname} filters={filters} />
            <PerPageSelect pathname={pathname} filters={filters} />
            <SortSelect pathname={pathname} filters={filters} />
          </div>
        </div>

        {result.items.length === 0 ? (
          <EmptyState title={emptyTitle} description={emptyDescription} />
        ) : filters.view === "list" ? (
          <>
            <ProductList products={result.items} locale={locale} />
            <div className="pt-2">
              <Pagination
                page={result.page}
                totalPages={result.totalPages}
                pathname={pathname}
                filters={filters}
              />
            </div>
          </>
        ) : (
          <>
            <ProductGrid
              products={result.items}
              locale={locale}
              columnsClassName={
                showFilters ? "grid-cols-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4" : undefined
              }
            />
            <div className="pt-2">
              <Pagination
                page={result.page}
                totalPages={result.totalPages}
                pathname={pathname}
                filters={filters}
              />
            </div>
          </>
        )}
      </div>
    </div>
  );
}
