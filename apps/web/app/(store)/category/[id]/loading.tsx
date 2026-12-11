import { Skeleton } from "@/components/ui/skeleton";
import { ProductGridSkeleton } from "@/components/store/product-grid";

const SECTION = "mx-auto w-full max-w-6xl px-4";

export default function CategoryLoading() {
  return (
    <div className={`${SECTION} py-6 sm:py-10`}>
      <Skeleton className="h-3 w-40" />
      <div className="mt-5 space-y-3 border-b border-line pb-6">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-4 w-full max-w-xl" />
      </div>
      <div className="mt-8 grid gap-8 lg:grid-cols-[240px_1fr]">
        <Skeleton className="hidden h-64 rounded-[var(--radius-card)] lg:block" />
        <div className="space-y-6">
          <div className="flex items-center justify-between border-b border-line pb-4">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-10 w-44" />
          </div>
          <ProductGridSkeleton count={8} />
        </div>
      </div>
    </div>
  );
}
