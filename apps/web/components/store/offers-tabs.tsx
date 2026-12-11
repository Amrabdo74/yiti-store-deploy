"use client";

import { useState } from "react";
import { ProductGrid } from "./product-grid";
import type { ProductCard } from "@yiti/shared";

export type OfferTab = { key: string; label: string; products: ProductCard[] };

/**
 * The old home page's tabbed block: one row of products, two headings that
 * swap it (coffee machines, discounts).
 *
 * The tabs hold no data of their own; the products arrive from the server, so
 * a tab with nothing in it simply is not rendered.
 */
export function OffersTabs({ tabs, locale }: { tabs: OfferTab[]; locale: string }) {
  const [active, setActive] = useState(0);
  const visible = tabs.filter((tab) => tab.products.length > 0);
  if (visible.length === 0) return null;

  const current = visible[Math.min(active, visible.length - 1)];

  return (
    <section className="mx-auto w-full max-w-6xl px-4 pt-12">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-line pb-3">
        <div role="tablist" aria-label={current.label} className="flex flex-wrap gap-2">
          {visible.map((tab, index) => (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={index === Math.min(active, visible.length - 1)}
              onClick={() => setActive(index)}
              className={`rounded-full border px-4 py-1.5 text-sm font-medium transition-colors ${
                index === Math.min(active, visible.length - 1)
                  ? "border-brand-700 bg-brand-700 text-white"
                  : "border-line-strong bg-surface text-ink-soft hover:border-brand-300 hover:text-brand-800"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-5">
        <ProductGrid products={current.products} locale={locale} />
      </div>
    </section>
  );
}
