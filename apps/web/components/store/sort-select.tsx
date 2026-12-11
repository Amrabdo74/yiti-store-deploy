"use client";

import { useLocale, useT } from "@/lib/i18n/context";
import { localeHref } from "@/lib/i18n/config";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { catalogHref, SORT_OPTIONS, type CatalogFilters } from "@/lib/catalog-params";
import type { ProductSort } from "@yiti/shared";

/**
 * Sort picker. It pushes a new URL instead of holding state, so the listing
 * stays a server component and the choice survives a refresh or a share.
 */
export function SortSelect({
  pathname,
  filters,
}: {
  pathname: string;
  filters: CatalogFilters;
}) {
  const router = useRouter();
  const locale = useLocale();
  const t = useT();
  const [isPending, startTransition] = useTransition();

  return (
    <label className="flex items-center gap-2 text-sm text-muted">
      <span className="whitespace-nowrap">{t("ترتيب:")}</span>
      <select
        value={filters.sort}
        disabled={isPending}
        onChange={(event) => {
          const sort = event.target.value as ProductSort;
          // Changing the sort restarts at page 1: the old page number means
          // something else once the order changes.
          const href = catalogHref(pathname, { ...filters, sort, page: 1 });
          startTransition(() => router.push(localeHref(locale, href), { scroll: false }));
        }}
        className="h-10 rounded-[var(--radius-control)] border border-line-strong bg-surface px-3 text-sm text-ink transition-colors hover:border-ink-soft/60 focus:border-brand-500 focus:outline-none disabled:opacity-60"
      >
        {SORT_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>
            {t(option.label)}
          </option>
        ))}
      </select>
    </label>
  );
}
