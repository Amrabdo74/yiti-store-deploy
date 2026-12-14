"use client";

import { useState, type ReactNode } from "react";

/**
 * The two tabs the old product page keeps under the buy box: «وصف المنتج» with
 * the description and the specification table, and «التعليقات» with the reviews
 * and the review form. The old page shows one at a time, so this does too.
 */
export function ProductTabs({
  descriptionLabel,
  reviewsLabel,
  reviewsCount,
  description,
  reviews,
}: {
  descriptionLabel: string;
  reviewsLabel: string;
  reviewsCount: number;
  description: ReactNode;
  reviews: ReactNode;
}) {
  const [active, setActive] = useState<"description" | "reviews">("description");
  const tab = (key: "description" | "reviews", label: string, count?: number) => (
    <button
      type="button"
      onClick={() => setActive(key)}
      aria-selected={active === key}
      role="tab"
      className={
        active === key
          ? "border-b-2 border-brand-700 px-4 py-3 text-sm font-semibold text-brand-800"
          : "border-b-2 border-transparent px-4 py-3 text-sm text-muted transition-colors hover:text-ink"
      }
    >
      {label}
      {count !== undefined && count > 0 ? <span className="ms-1 text-xs font-normal">({count})</span> : null}
    </button>
  );

  return (
    <section className="mt-12 border-t border-line pt-2">
      <div role="tablist" className="flex items-center gap-2 border-b border-line">
        {tab("description", descriptionLabel)}
        {tab("reviews", reviewsLabel, reviewsCount)}
      </div>
      <div className="pt-6">{active === "description" ? description : reviews}</div>
    </section>
  );
}
