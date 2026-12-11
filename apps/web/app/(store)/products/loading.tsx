import { Skeleton } from "@/components/ui/skeleton";
import { ProductGridSkeleton } from "@/components/store/product-grid";

const SECTION = "mx-auto w-full max-w-6xl px-4";

export default function ProductsLoading() {
  return (
    <div className={`${SECTION} py-6 sm:py-10`}>
      <Skeleton className="h-3 w-32" />
      <div className="mt-5 space-y-3 border-b border-line pb-6">
        <Skeleton className="h-8 w-44" />
        <Skeleton className="h-4 w-72" />
      </div>
      <div className="mt-8 grid gap-8 lg:grid-cols-[240px_1fr]">
        <Skeleton className="hidden h-64 rounded-[var(--radius-card)] lg:block" />
        <ProductGridSkeleton count={8} />
      </div>
    </div>
  );
}
