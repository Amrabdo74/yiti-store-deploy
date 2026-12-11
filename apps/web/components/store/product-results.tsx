import { EmptyState } from "./empty-state";
import { FilterPanel } from "./filter-panel";
import { Pagination } from "./pagination";
import { PerPageSelect } from "./per-page-select";
import { ProductGrid } from "./product-grid";
import { SortSelect } from "./sort-select";
import type { CatalogFilters } from "@/lib/catalog-params";
import type { Paginated, ProductCard } from "@yiti/shared";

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
  showFilters = true,
}: {
  pathname: string;
  filters: CatalogFilters;
  result: Paginated<ProductCard>;
  emptyTitle: string;
  emptyDescription: string;
  showFilters?: boolean;
}) {
  const count = result.total;

  return (
    <div className={showFilters ? "grid gap-8 lg:grid-cols-[240px_1fr]" : undefined}>
      {showFilters ? (
        <>
          <details className="rounded-[var(--radius-card)] border border-line bg-surface p-4 lg:hidden">
            <summary className="cursor-pointer select-none text-sm font-semibold text-ink">
              الفلاتر
            </summary>
            <div className="pt-4">
              <FilterPanel pathname={pathname} filters={filters} idPrefix="mobile" />
            </div>
          </details>

          <aside className="hidden lg:block">
            <div className="sticky top-24 rounded-[var(--radius-card)] border border-line bg-surface p-5">
              <p className="mb-4 text-sm font-semibold text-ink">الفلاتر</p>
              <FilterPanel pathname={pathname} filters={filters} idPrefix="desktop" />
            </div>
          </aside>
        </>
      ) : null}

      <div className="min-w-0 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
          <p className="text-sm text-muted">
            {count > 0 ? (
              <>
                <span className="font-medium text-ink">{count.toLocaleString("en-OM")}</span> منتج
                {result.totalPages > 1 ? ` · صفحة ${result.page} من ${result.totalPages}` : null}
              </>
            ) : (
              "مفيش نتائج"
            )}
          </p>
          <div className="flex flex-wrap items-center gap-4">
            <PerPageSelect pathname={pathname} filters={filters} />
            <SortSelect pathname={pathname} filters={filters} />
          </div>
        </div>

        {result.items.length === 0 ? (
          <EmptyState title={emptyTitle} description={emptyDescription} />
        ) : (
          <>
            <ProductGrid
              products={result.items}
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
