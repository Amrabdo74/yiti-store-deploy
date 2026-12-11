"use client";

import Link from "next/link";
import { useCart } from "./cart-provider";

/** Header cart link with the live item count. */
export function CartLink() {
  const { totals, ready } = useCart();

  return (
    <Link
      href="/cart"
      className="relative flex items-center gap-2 rounded-[var(--radius-control)] px-3 py-2 text-sm text-white/85 transition-colors hover:bg-white/10 hover:text-white"
      aria-label={ready ? `السلة، ${totals.itemCount} قطعة` : "السلة"}
    >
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
      <span className="hidden sm:inline">السلة</span>
      {ready && totals.itemCount > 0 ? (
        <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-white px-1 text-[11px] font-semibold text-brand-900">
          {totals.itemCount}
        </span>
      ) : null}
    </Link>
  );
}
