"use client";

import { LocaleLink } from "@/lib/i18n/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useLocale, useT } from "@/lib/i18n/context";
import { localeHref } from "@/lib/i18n/config";
import type { CatalogFilters } from "@/lib/catalog-params";

/**
 * Price and availability filters as a plain GET form.
 *
 * No client state: submitting reloads the URL with the new query string, which
 * keeps filtering shareable and working without JS. The sort and the search
 * term are carried along in hidden fields, and the page resets to 1.
 */
export function FilterPanel({
  pathname,
  filters,
  idPrefix,
}: {
  pathname: string;
  filters: CatalogFilters;
  idPrefix: string;
}) {
  const t = useT();
  const locale = useLocale();
  const base = localeHref(locale, pathname);
  const hasFilters = filters.minPrice !== undefined || filters.maxPrice !== undefined || filters.inStock;

  return (
    <form action={base} method="get" className="space-y-5">
      {filters.q ? <input type="hidden" name="q" value={filters.q} /> : null}
      {filters.sort !== "newest" ? <input type="hidden" name="sort" value={filters.sort} /> : null}

      <fieldset className="space-y-3">
        <legend className="text-sm font-semibold text-ink">{t("السعر (ر.ع.)")}</legend>
        <div className="flex items-center gap-2">
          <label className="flex-1">
            <span className="mb-1 block text-xs text-muted">{t("من")}</span>
            <Input
              type="number"
              name="min"
              inputMode="decimal"
              min={0}
              step="0.001"
              defaultValue={filters.minPrice ?? ""}
              placeholder="0.000"
              className="h-10"
              aria-label={t("أقل سعر")}
            />
          </label>
          <label className="flex-1">
            <span className="mb-1 block text-xs text-muted">{t("إلى")}</span>
            <Input
              type="number"
              name="max"
              inputMode="decimal"
              min={0}
              step="0.001"
              defaultValue={filters.maxPrice ?? ""}
              placeholder="0.000"
              className="h-10"
              aria-label={t("أعلى سعر")}
            />
          </label>
        </div>
      </fieldset>

      <div className="space-y-3 border-t border-line pt-4">
        <label htmlFor={`${idPrefix}-stock`} className="flex cursor-pointer items-center gap-2.5 text-sm text-ink-soft">
          <input
            id={`${idPrefix}-stock`}
            type="checkbox"
            name="stock"
            value="1"
            defaultChecked={filters.inStock}
            className="h-4 w-4 rounded border-line-strong accent-brand-700"
          />
          {t("المتوفر فقط")}
        </label>
      </div>

      <div className="flex flex-col gap-2">
        <Button type="submit" size="sm" className="w-full">
          {t("تطبيق الفلاتر")}
        </Button>
        {hasFilters ? (
          <LocaleLink
            href={base + (filters.q ? `?q=${encodeURIComponent(filters.q)}` : "")}
            className="text-center text-xs text-muted underline-offset-4 hover:text-ink hover:underline"
          >
            {t("إزالة الفلاتر")}
          </LocaleLink>
        ) : null}
      </div>
    </form>
  );
}
