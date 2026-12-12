"use client";

import { useEffect, useRef, useState } from "react";
import { LocaleLink } from "@/lib/i18n/link";
import { Input } from "@/components/ui/input";
import { useLocale, useT } from "@/lib/i18n/context";
import { localeHref } from "@/lib/i18n/config";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { catalogHref, type CatalogFilters } from "@/lib/catalog-params";
import type { ProductFacets } from "@/lib/api/products";
import { SafeImage } from "./safe-image";
import { productImageUrl } from "@/lib/images";

/**
 * The listing's filter column, the way the old store draws it.
 *
 * Every change applies at once: the URL is replaced with the new query string
 * and the page re-renders with the new set, its counts and its pagination. There
 * is no Apply button, because the old store had none either.
 *
 * Order, top to bottom: the heading with Clear, the price range, availability,
 * the child categories as a scrolling list with pictures, the brands as a single
 * choice with their logos and counts, then one accordion per attribute.
 */
export function FilterPanel({
  pathname,
  filters,
  facets,
  idPrefix,
}: {
  pathname: string;
  filters: CatalogFilters;
  facets?: ProductFacets;
  idPrefix: string;
}) {
  const t = useT();
  const locale = useLocale();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [minPrice, setMinPrice] = useState(filters.minPrice !== undefined ? String(filters.minPrice) : "");
  const [maxPrice, setMaxPrice] = useState(filters.maxPrice !== undefined ? String(filters.maxPrice) : "");
  const timer = useRef<number | null>(null);

  useEffect(() => {
    setMinPrice(filters.minPrice !== undefined ? String(filters.minPrice) : "");
    setMaxPrice(filters.maxPrice !== undefined ? String(filters.maxPrice) : "");
  }, [filters.minPrice, filters.maxPrice]);

  const apply = (next: Partial<CatalogFilters>) => {
    const merged: CatalogFilters = { ...filters, ...next, page: 1 };
    const href = catalogHref(pathname, merged);
    startTransition(() => router.replace(localeHref(locale, href), { scroll: false }));
  };

  const applyPrice = () => {
    const min = minPrice.trim() === "" ? undefined : Number(minPrice);
    const max = maxPrice.trim() === "" ? undefined : Number(maxPrice);
    apply({
      minPrice: Number.isFinite(min) ? min : undefined,
      maxPrice: Number.isFinite(max) ? max : undefined,
    });
  };

  const queuePrice = () => {
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(applyPrice, 600);
  };

  const hasAny =
    filters.minPrice !== undefined ||
    filters.maxPrice !== undefined ||
    filters.inStock ||
    filters.brand !== undefined ||
    filters.attributes.length > 0;

  const section = "border-t border-line pt-4";
  const legend = "mb-2 text-sm font-semibold text-ink";
  const count = "text-[11px] text-muted";

  const toggleAttribute = (key: string, checked: boolean) => {
    const next = checked ? [...filters.attributes, key] : filters.attributes.filter((value) => value !== key);
    apply({ attributes: [...new Set(next)] });
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-bold tracking-wide text-ink">{t("الفلاتر")}</p>
        {hasAny ? (
          <LocaleLink
            href={localeHref(
              locale,
              catalogHref(pathname, {
                q: filters.q,
                sort: filters.sort,
                perPage: filters.perPage,
                view: filters.view,
                attributes: [],
              }),
            )}
            className="text-xs text-brand-700 hover:underline"
          >
            {t("إزالة الفلاتر")}
          </LocaleLink>
        ) : null}
      </div>

      <div className={section}>
        <p className={legend}>{t("السعر (ر.ع.)")}</p>
        <div className="flex items-center gap-2">
          <Input
            type="number"
            inputMode="decimal"
            min={0}
            step="0.001"
            value={minPrice}
            onChange={(event) => {
              setMinPrice(event.target.value);
              queuePrice();
            }}
            placeholder={t("من")}
            aria-label={t("أقل سعر")}
            className="h-10"
          />
          <Input
            type="number"
            inputMode="decimal"
            min={0}
            step="0.001"
            value={maxPrice}
            onChange={(event) => {
              setMaxPrice(event.target.value);
              queuePrice();
            }}
            placeholder={t("إلى")}
            aria-label={t("أعلى سعر")}
            className="h-10"
          />
        </div>
      </div>

      <fieldset className={section}>
        <legend className={legend}>{t("التوفر")}</legend>
        <label className="flex items-center gap-2 py-1 text-sm text-ink-soft">
          <input
            type="radio"
            name={`${idPrefix}-stock`}
            checked={!filters.inStock}
            onChange={() => apply({ inStock: false })}
            className="h-4 w-4 accent-[var(--color-brand-700)]"
          />
          {t("الكل")}
        </label>
        <label className="flex items-center gap-2 py-1 text-sm text-ink-soft">
          <input
            type="radio"
            name={`${idPrefix}-stock`}
            checked={filters.inStock}
            onChange={() => apply({ inStock: true })}
            className="h-4 w-4 accent-[var(--color-brand-700)]"
          />
          {t("المتوفر فقط")}
        </label>
      </fieldset>

      {facets && facets.subcategories.length > 0 ? (
        <details className={section} open>
          <summary className="cursor-pointer select-none text-sm font-semibold text-ink">
            {t("الأقسام الفرعية")}
          </summary>
          <ul className="mt-2 max-h-64 space-y-1.5 overflow-y-auto pe-1">
            {facets.subcategories.map((child) => (
              <li key={child.id}>
                <LocaleLink
                  href={localeHref(locale, catalogHref(`/category/${child.id}`, { ...filters, page: 1 }))}
                  className="flex items-center gap-2 border border-line bg-surface p-1.5 text-xs text-ink-soft transition-colors hover:border-line-strong hover:text-brand-800"
                >
                  <span className="block h-9 w-9 shrink-0 overflow-hidden bg-canvas">
                    <SafeImage src={productImageUrl(child.image)} className="h-full w-full object-contain" />
                  </span>
                  <span className="line-clamp-2 flex-1 leading-4">{child.name}</span>
                  <span className={count}>{child.count.toLocaleString("en-OM")}</span>
                </LocaleLink>
              </li>
            ))}
          </ul>
        </details>
      ) : null}

      {facets && facets.brands.length > 0 ? (
        <details className={section} open>
          <summary className="cursor-pointer select-none text-sm font-semibold text-ink">{t("الماركات")}</summary>
          <div className="mt-2 max-h-72 space-y-1 overflow-y-auto pe-1">
            <label className="flex items-center gap-2 py-1 text-sm text-ink-soft">
              <input
                type="radio"
                name={`${idPrefix}-brand`}
                checked={filters.brand === undefined}
                onChange={() => apply({ brand: undefined })}
                className="h-4 w-4 accent-[var(--color-brand-700)]"
              />
              {t("كل الماركات")}
            </label>
            {facets.brands.map((brand) => (
              <label key={brand.id} className="flex items-center gap-2 py-1 text-sm text-ink-soft">
                <input
                  type="radio"
                  name={`${idPrefix}-brand`}
                  checked={filters.brand === brand.id}
                  onChange={() => apply({ brand: brand.id })}
                  className="h-4 w-4 accent-[var(--color-brand-700)]"
                />
                <span className="block h-[45px] w-[45px] shrink-0 overflow-hidden bg-canvas">
                  <SafeImage src={productImageUrl(brand.image)} className="h-full w-full object-contain" />
                </span>
                <span className="line-clamp-2 flex-1 leading-4">{brand.name}</span>
                <span className={count}>{brand.count.toLocaleString("en-OM")}</span>
              </label>
            ))}
          </div>
        </details>
      ) : null}

      {facets && facets.attributes.length > 0
        ? facets.attributes.map((attribute) => (
            <details key={attribute.id} className={section}>
              <summary className="cursor-pointer select-none text-sm font-semibold text-ink">
                {attribute.name}
              </summary>
              <div className="mt-2 max-h-56 space-y-1 overflow-y-auto pe-1">
                {attribute.values.map((value) => {
                  const key = `${attribute.id}:${value.text}`;
                  return (
                    <label key={key} className="flex items-center gap-2 py-1 text-sm text-ink-soft">
                      <input
                        type="checkbox"
                        checked={filters.attributes.includes(key)}
                        onChange={(event) => toggleAttribute(key, event.target.checked)}
                        className="h-4 w-4 accent-[var(--color-brand-700)]"
                      />
                      <span className="line-clamp-1 flex-1 leading-4">{value.text}</span>
                      <span className={count}>{value.count.toLocaleString("en-OM")}</span>
                    </label>
                  );
                })}
              </div>
            </details>
          ))
        : null}

      {isPending ? <p className="text-xs text-muted">{t("بيتحمّل…")}</p> : null}
    </div>
  );
}
