/**
 * What the dashboard shows while a screen is fetching.
 *
 * It keeps the page header and one row shape, so the layout does not jump when
 * the real table arrives.
 */
export default function AdminLoading() {
  return (
    <div className="space-y-4" aria-busy="true" aria-live="polite">
      <div className="flex items-center justify-between border-b border-line pb-3">
        <div className="h-5 w-32 animate-pulse rounded bg-line" />
        <div className="h-8 w-40 animate-pulse rounded-[var(--radius-control)] bg-line" />
      </div>
      <div className="overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface">
        {[0, 1, 2, 3, 4, 5].map((row) => (
          <div
            key={row}
            className="flex items-center gap-3 border-b border-line px-3 py-3 last:border-b-0"
          >
            <div className="h-3 w-16 animate-pulse rounded bg-line" />
            <div className="h-3 flex-1 animate-pulse rounded bg-line" />
            <div className="h-3 w-24 animate-pulse rounded bg-line" />
            <div className="hidden h-3 w-20 animate-pulse rounded bg-line sm:block" />
          </div>
        ))}
      </div>
      <span className="sr-only">جارٍ التحميل…</span>
    </div>
  );
}
