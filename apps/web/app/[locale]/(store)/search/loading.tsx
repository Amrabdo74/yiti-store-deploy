import { Skeleton } from "@/components/ui/skeleton";
import { ProductGridSkeleton } from "@/components/store/product-grid";

const SECTION = "mx-auto w-full max-w-6xl px-4";

export default function SearchLoading() {
  return (
    <div className={`${SECTION} py-6 sm:py-10`}>
      <Skeleton className="h-3 w-32" />
      <div className="mt-5 space-y-4 border-b border-line pb-6">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-11 w-full max-w-xl" />
      </div>
      <div className="mt-8 space-y-6">
        <Skeleton className="h-4 w-24" />
        <ProductGridSkeleton count={8} />
      </div>
    </div>
  );
}
