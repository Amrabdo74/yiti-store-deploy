import type { ProductSort } from "./queries/types";

/**
 * URL <-> filter mapping for the catalogue screens.
 *
 * The URL is the only state: filters, sort and page live in the query string,
 * so a filtered listing is shareable, bookmarkable and works without JS.
 */

export type CatalogFilters = {
  page: number;
  sort: ProductSort;
  minPrice?: number;
  maxPrice?: number;
  inStock: boolean;
  q: string;
  /** Manufacturer (brand) id, used by the brands page. */
  brand?: number;
};

export type SearchParamsInput = Record<string, string | string[] | undefined>;

export const SORT_OPTIONS: { value: ProductSort; label: string }[] = [
  { value: "newest", label: "الأحدث" },
  { value: "price-asc", label: "السعر: من الأقل للأعلى" },
  { value: "price-desc", label: "السعر: من الأعلى للأقل" },
  { value: "popular", label: "الأكثر مشاهدة" },
];

const SORT_VALUES = new Set<string>(SORT_OPTIONS.map((option) => option.value));

function firstValue(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? "";
  return value ?? "";
}

function toPrice(value: string): number | undefined {
  if (value.trim() === "") return undefined;
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 0) return undefined;
  return parsed;
}

export function parseCatalogParams(input: SearchParamsInput): CatalogFilters {
  const pageRaw = Number(firstValue(input.page));
  const sortRaw = firstValue(input.sort);
  const minPrice = toPrice(firstValue(input.min));
  const maxPrice = toPrice(firstValue(input.max));
  const q = firstValue(input.q).trim().slice(0, 100);
  const brandRaw = Number(firstValue(input.brand));

  return {
    page: Number.isFinite(pageRaw) && pageRaw >= 1 ? Math.trunc(pageRaw) : 1,
    sort: SORT_VALUES.has(sortRaw) ? (sortRaw as ProductSort) : "newest",
    // A reversed range would silently return nothing; swap it instead.
    minPrice: minPrice !== undefined && maxPrice !== undefined && minPrice > maxPrice ? maxPrice : minPrice,
    maxPrice: minPrice !== undefined && maxPrice !== undefined && minPrice > maxPrice ? minPrice : maxPrice,
    inStock: firstValue(input.stock) === "1",
    q,
    brand: Number.isSafeInteger(brandRaw) && brandRaw > 0 ? brandRaw : undefined,
  };
}

/** Query string for the current filters, with defaults left out. */
export function catalogQueryString(filters: Partial<CatalogFilters>): string {
  const params = new URLSearchParams();
  if (filters.q) params.set("q", filters.q);
  if (filters.sort && filters.sort !== "newest") params.set("sort", filters.sort);
  if (filters.minPrice !== undefined) params.set("min", String(filters.minPrice));
  if (filters.maxPrice !== undefined) params.set("max", String(filters.maxPrice));
  if (filters.inStock) params.set("stock", "1");
  if (filters.brand !== undefined) params.set("brand", String(filters.brand));
  if (filters.page && filters.page > 1) params.set("page", String(filters.page));
  return params.toString();
}

/** Path plus query string, for links and router pushes. */
export function catalogHref(pathname: string, filters: Partial<CatalogFilters>): string {
  const query = catalogQueryString(filters);
  return query ? `${pathname}?${query}` : pathname;
}
