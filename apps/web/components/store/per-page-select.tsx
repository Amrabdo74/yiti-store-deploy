"use client";

import { useLocale, useT } from "@/lib/i18n/context";
import { localeHref } from "@/lib/i18n/config";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { catalogHref, PER_PAGE_OPTIONS, type CatalogFilters } from "@/lib/catalog-params";

/**
 * "Show 12 / 25 / 50 / 75 / 100", the page-size control from the old store's
 * toolbar. Like the sort picker it pushes a URL, so the listing stays a server
 * component and the choice survives a refresh.
 */
export function PerPageSelect({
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
      <span className="whitespace-nowrap">{t("اعرض:")}</span>
      <select
        value={filters.perPage}
        disabled={isPending}
        onChange={(event) => {
          const perPage = Number(event.target.value);
          // A bigger page changes what page 1 means, so start over from it.
          const href = catalogHref(pathname, { ...filters, perPage, page: 1 });
          startTransition(() => router.push(localeHref(locale, href), { scroll: false }));
        }}
        className="h-10 rounded-[var(--radius-control)] border border-line-strong bg-surface px-3 text-sm text-ink transition-colors hover:border-ink-soft/60 focus:border-brand-500 focus:outline-none disabled:opacity-60"
      >
        {PER_PAGE_OPTIONS.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    </label>
  );
}
