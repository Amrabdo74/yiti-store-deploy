"use client";

import Link from "next/link";
import { useCart } from "./cart-provider";

/**
 * Header cart link with the live item count.
 *
 * The count is a badge anchored to the icon's top corner, inside the link, so
 * it overlaps the icon instead of sitting beside it and never pushes the header
 * around as the number grows.
 */
export function CartLink() {
  const { totals, ready } = useCart();
  const count = totals.itemCount;

  return (
    <Link
      href="/cart"
      className="relative flex items-center gap-2 rounded-[var(--radius-control)] px-3 py-2 text-sm text-white/85 transition-colors hover:bg-white/10 hover:text-white"
      aria-label={ready ? `السلة، ${count} قطعة` : "السلة"}
    >
      <span className="relative inline-flex">
        <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className="h-5 w-5">
          <path
            d="M3 5h2l1.6 8.2a1 1 0 001 .8h6.9a1 1 0 001-.8L17 7H6"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="8.5" cy="16.5" r="1" fill="currentColor" />
          <circle cx="14.5" cy="16.5" r="1" fill="currentColor" />
        </svg>
        {ready && count > 0 ? (
          <span className="pointer-events-none absolute -end-2 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-white px-1 text-[10px] font-semibold leading-none text-brand-900 shadow-sm">
            {count > 99 ? "99+" : count}
          </span>
        ) : null}
      </span>
      <span className="hidden sm:inline">السلة</span>
    </Link>
  );
}
