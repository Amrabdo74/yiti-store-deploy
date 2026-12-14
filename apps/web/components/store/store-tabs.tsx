"use client";

import { useState, type ReactNode } from "react";

/**
 * The tabs the old store page keeps under the seller's header: about the store,
 * its shipping policy, its return policy, how to reach the seller, and its
 * reviews. The old page shows one panel at a time, so this does too.
 */
export function StoreTabs({
  tabs,
}: {
  tabs: { key: string; label: string; content: ReactNode }[];
}) {
  const [active, setActive] = useState(tabs[0]?.key ?? "");
  const current = tabs.find((tab) => tab.key === active) ?? tabs[0];
  return (
    <section className="mt-6">
      <div role="tablist" className="flex flex-wrap items-center gap-1 border-b border-line">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            type="button"
            role="tab"
            aria-selected={tab.key === active}
            onClick={() => setActive(tab.key)}
            className={
              tab.key === active
                ? "border-b-2 border-brand-700 px-4 py-3 text-sm font-semibold text-brand-800"
                : "border-b-2 border-transparent px-4 py-3 text-sm text-muted transition-colors hover:text-ink"
            }
          >
            {tab.label}
          </button>
        ))}
      </div>
      <div className="border border-t-0 border-line bg-surface p-5 text-sm leading-7 text-ink-soft">
        {current?.content}
      </div>
    </section>
  );
}
