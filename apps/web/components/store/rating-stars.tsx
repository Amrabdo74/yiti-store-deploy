import { cn } from "@/lib/cn";

/** Five stars, filled to the nearest half. Purely presentational. */
export function RatingStars({ rating, className }: { rating: number; className?: string }) {
  const safe = Math.max(0, Math.min(5, rating));

  return (
    <span
      className={cn("inline-flex items-center gap-0.5", className)}
      role="img"
      aria-label={`${safe} من 5`}
    >
      {Array.from({ length: 5 }, (_, index) => {
        const fill = Math.max(0, Math.min(1, safe - index));
        return (
          <span key={index} className="relative inline-block h-3.5 w-3.5">
            <Star className="absolute inset-0 text-line-strong" />
            <span className="absolute inset-0 overflow-hidden" style={{ width: `${fill * 100}%` }}>
              <Star className="h-3.5 w-3.5 text-accent-500" />
            </span>
          </span>
        );
      })}
    </span>
  );
}

function Star({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M10 1.6l2.6 5.3 5.9.9-4.3 4.1 1 5.8L10 15l-5.2 2.7 1-5.8L1.5 7.8l5.9-.9L10 1.6z" />
    </svg>
  );
}
