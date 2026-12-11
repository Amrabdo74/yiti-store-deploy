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
 * Wishlist and compare links for the store header.
 *
 * Both sit beside the cart and carry their own count, drawn the same way, so the
 * header reads as one row of the same kind of thing.
 */
export function SavedLinks({ variant }: { variant: "desktop" | "mobile" }) {
  const t = useT();
  const { wishlist, compare, ready } = useSaved();
  const base = "relative flex items-center rounded-[var(--radius-control)] px-2 py-2 text-white/85 transition-colors hover:bg-white/10 hover:text-white";

  return (
    <div className="flex items-center gap-1">
      <LocaleLink
        href="/wishlist"
        className={base}
        aria-label={ready ? `${t("المفضلة")}، ${wishlist.length}` : t("المفضلة")}
        title={t("المفضلة")}
      >
        <span className="relative inline-flex">
          <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className="h-5 w-5">
            <path
              d="M10 16.5S3.5 12.7 3.5 8.4A3.4 3.4 0 0110 6.6a3.4 3.4 0 016.5 1.8c0 4.3-6.5 8.1-6.5 8.1z"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
          </svg>
          {ready ? <Count value={wishlist.length} /> : null}
        </span>
      </LocaleLink>

      <LocaleLink
        href="/compare"
        className={base}
        aria-label={ready ? `${t("مقارنة المنتجات")}، ${compare.length}` : t("مقارنة المنتجات")}
        title={t("مقارنة المنتجات")}
      >
        <span className="relative inline-flex">
          <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className="h-5 w-5">
            <path
              d="M4 4v12M10 4v12M16 4v12"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            <path d="M2.5 9h3M8.5 6h3M14.5 11h3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
          {ready ? <Count value={compare.length} /> : null}
        </span>
      </LocaleLink>

      {variant === "mobile" ? null : null}
    </div>
  );
}
