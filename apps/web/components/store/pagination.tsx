"use client";

import { LocaleLink } from "@/lib/i18n/link";
import { useLocale, useT } from "@/lib/i18n/context";
import { localeHref } from "@/lib/i18n/config";
import { catalogHref, type CatalogFilters } from "@/lib/catalog-params";
import { cn } from "@/lib/cn";

/**
 * Page links. Rendering real anchors (not buttons) keeps pagination working
 * without JS and makes every page shareable.
 */
export function Pagination({
  page,
  totalPages,
  pathname,
  filters,
}: {
  page: number;
  totalPages: number;
  pathname: string;
  filters: CatalogFilters;
}) {
  const t = useT();
  const locale = useLocale();
  if (totalPages <= 1) return null;

  const pages = pageWindow(page, totalPages);
  const href = (target: number) => localeHref(locale, catalogHref(pathname, { ...filters, page: target }));

  const itemClass =
    "flex h-9 min-w-9 items-center justify-center rounded-[var(--radius-control)] border px-3 text-sm transition-colors";
  const idle = "border-line bg-surface text-ink-soft hover:border-line-strong hover:text-ink";
  const active = "border-brand-700 bg-brand-700 text-white";
  const disabled = "pointer-events-none border-line bg-canvas text-muted/60";

  return (
    <nav aria-label="تصفح الصفحات" className="flex flex-wrap items-center justify-center gap-2">
      {page > 1 ? (
        <LocaleLink href={href(page - 1)} className={cn(itemClass, idle)} rel="prev">
          {t("السابق")}
        </LocaleLink>
      ) : (
        <span className={cn(itemClass, disabled)}>{t("السابق")}</span>
      )}

      {pages.map((entry, index) =>
        entry === "gap" ? (
          <span key={`gap-${index}`} className="px-1 text-sm text-muted">
            …
          </span>
        ) : (
          <LocaleLink
            key={entry}
            href={href(entry)}
            aria-current={entry === page ? "page" : undefined}
            className={cn(itemClass, entry === page ? active : idle)}
          >
            {entry}
          </LocaleLink>
        ),
      )}

      {page < totalPages ? (
        <LocaleLink href={href(page + 1)} className={cn(itemClass, idle)} rel="next">
          {t("التالي")}
        </LocaleLink>
      ) : (
        <span className={cn(itemClass, disabled)}>{t("التالي")}</span>
      )}
    </nav>
  );
}

/** First, last, current and its neighbours, with gaps for long ranges. */
function pageWindow(page: number, totalPages: number): (number | "gap")[] {
  const wanted = new Set<number>([1, totalPages, page - 1, page, page + 1]);
  const numbers = [...wanted].filter((n) => n >= 1 && n <= totalPages).sort((a, b) => a - b);

  const result: (number | "gap")[] = [];
  for (const [index, value] of numbers.entries()) {
    const previous = numbers[index - 1];
    if (previous !== undefined && value - previous > 1) result.push("gap");
    result.push(value);
  }
  return result;
}
