import { Skeleton } from "@/components/ui/skeleton";

const SECTION = "mx-auto w-full max-w-6xl px-4";

export default function ProductLoading() {
  return (
    <div className={`${SECTION} py-6 sm:py-10`}>
      <Skeleton className="h-3 w-48" />
      <div className="mt-6 grid gap-8 lg:grid-cols-2 lg:gap-12">
        <Skeleton className="aspect-square w-full rounded-[var(--radius-card)]" />
        <div className="space-y-5">
          <Skeleton className="h-5 w-24" />
          <Skeleton className="h-9 w-full" />
          <Skeleton className="h-9 w-2/3" />
          <div className="border-y border-line py-5">
            <Skeleton className="h-7 w-40" />
          </div>
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-5/6" />
          <Skeleton className="h-4 w-4/6" />
        </div>
      </div>
    </div>
  );
}
