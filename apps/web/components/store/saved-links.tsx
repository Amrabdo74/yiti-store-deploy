"use client";

import { LocaleLink } from "@/lib/i18n/link";
import { useT } from "@/lib/i18n/context";
import { useSaved } from "./saved-provider";

function Count({ value }: { value: number }) {
  if (value === 0) return null;
  return (
    <span className="pointer-events-none absolute -end-2 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-white px-1 text-[10px] font-semibold leading-none text-brand-900 shadow-sm">
      {value > 99 ? "99+" : value}
    </span>
  );
}

/**
 * One saved list as a header icon with its count.
 *
 * The narrow bar shows the wishlist and the compare list on either side of the
 * logo, so each is its own link rather than the pair this file used to draw.
 */
export function SavedLink({ kind, withLabel = false }: { kind: "wishlist" | "compare"; withLabel?: boolean }) {
  const t = useT();
  const { wishlist, compare, ready } = useSaved();
  const value = kind === "wishlist" ? wishlist.length : compare.length;
  const label = kind === "wishlist" ? t("المفضلة") : t("مقارنة المنتجات");

  return (
    <LocaleLink
      href={kind === "wishlist" ? "/wishlist" : "/compare"}
      className={
        withLabel
          ? "relative flex h-11 items-center gap-1.5 rounded-[var(--radius-control)] px-2 text-white/85 transition-colors hover:bg-white/10 hover:text-white"
          : "relative flex h-11 w-11 items-center justify-center rounded-[var(--radius-control)] text-white/85 transition-colors hover:bg-white/10 hover:text-white"
      }
      aria-label={ready ? `${label}، ${value}` : label}
      title={label}
    >
      <span className="relative inline-flex">
        {kind === "wishlist" ? (
          <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className="h-5 w-5">
            <path
              d="M10 16.5S3.5 12.7 3.5 8.4A3.4 3.4 0 0110 6.6a3.4 3.4 0 016.5 1.8c0 4.3-6.5 8.1-6.5 8.1z"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
          </svg>
        ) : (
          <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className="h-5 w-5">
            <path d="M4 4v12M10 4v12M16 4v12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            <path d="M2.5 9h3M8.5 6h3M14.5 11h3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
        )}
        {ready ? <Count value={value} /> : null}
      </span>
      {withLabel ? <span className="whitespace-nowrap text-xs">{label}</span> : null}
    </LocaleLink>
  );
}

/** Both lists side by side, for a bar that has room for them. */
export function SavedLinks() {
  return (
    <div className="flex items-center gap-1">
      <SavedLink kind="wishlist" />
      <SavedLink kind="compare" />
    </div>
  );
}
