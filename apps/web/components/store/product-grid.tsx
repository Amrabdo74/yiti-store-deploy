import { ProductCard } from "./product-card";
import { Skeleton } from "@/components/ui/skeleton";
import type { ProductCard as ProductCardData } from "@yiti/shared";

const DEFAULT_COLUMNS = "grid-cols-2 sm:grid-cols-3 lg:grid-cols-4";

export function ProductGrid({
  products,
  locale,
  columnsClassName = DEFAULT_COLUMNS,
}: {
  products: ProductCardData[];
  /** The language of the page, so a price prints in that language's currency. */
  locale: string;
  /** Lets a listing with a filter column use fewer, wider cards. */
  columnsClassName?: string;
}) {
  return (
    <div className={`grid gap-4 ${columnsClassName}`}>
      {products.map((product) => (
        <ProductCard key={product.id} product={product} locale={locale} />
      ))}
    </div>
  );
}

export function ProductGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface">
          <Skeleton className="aspect-[4/5] rounded-none" />
          <div className="space-y-2 p-4">
            <Skeleton className="h-3 w-16" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-24" />
          </div>
        </div>
      ))}
    </div>
  );
}
