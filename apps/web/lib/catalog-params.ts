import type { ProductSort } from "@yiti/shared";

/**
 * URL <-> filter mapping for the catalogue screens.
 *
 * The URL is the only state: filters, sort and page live in the query string,
 * so a filtered listing is shareable, bookmarkable and works without JS.
 */

export type CatalogFilters = {
  page: number;
  perPage: number;
  sort: ProductSort;
  minPrice?: number;
  maxPrice?: number;
  inStock: boolean;
  q: string;
  /** Manufacturer (brand) id, used by the brands page. */
  brand?: number;
  /** How the listing is drawn: a grid of cards, or a row per product. */
  view: "grid" | "list";
  /** Attribute filters as "attributeId:text", the old table's own shape. */
  attributes: string[];
};

export type SearchParamsInput = Record<string, string | string[] | undefined>;

/** The old toolbar's nine orders, in its own order and wording. */
export const SORT_OPTIONS: { value: ProductSort; label: string }[] = [
  { value: "default", label: "الافتراضي" },
  { value: "name-asc", label: "الإسم من أ - ي" },
  { value: "name-desc", label: "الإسم من ي - أ" },
  { value: "price-asc", label: "حسب السعر (منخفض > مرتفع)" },
  { value: "price-desc", label: "حسب السعر (مرتفع > منخفض)" },
  { value: "rating-desc", label: "تقييم (مرتفع)" },
  { value: "rating-asc", label: "تقييم (منخفض)" },
  { value: "model-asc", label: "النوع (أ - ي)" },
  { value: "model-desc", label: "النوع (ي - أ)" },
];

const SORT_VALUES = new Set<string>(SORT_OPTIONS.map((option) => option.value));

/**
 * The page sizes the old store's toolbar offers (Show 12 / 25 / 50 / 75 / 100).
 * 12 is its default.
 */
export const PER_PAGE_OPTIONS = [12, 25, 50, 75, 100] as const;
export const DEFAULT_PER_PAGE = 12;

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

  const perPageRaw = Number(firstValue(input.per));

  return {
    page: Number.isFinite(pageRaw) && pageRaw >= 1 ? Math.trunc(pageRaw) : 1,
    perPage: (PER_PAGE_OPTIONS as readonly number[]).includes(perPageRaw)
      ? perPageRaw
      : DEFAULT_PER_PAGE,
    sort: SORT_VALUES.has(sortRaw) ? (sortRaw as ProductSort) : "default",
    // A reversed range would silently return nothing; swap it instead.
    minPrice: minPrice !== undefined && maxPrice !== undefined && minPrice > maxPrice ? maxPrice : minPrice,
    maxPrice: minPrice !== undefined && maxPrice !== undefined && minPrice > maxPrice ? minPrice : maxPrice,
    inStock: firstValue(input.stock) === "1",
    q,
    brand: Number.isSafeInteger(brandRaw) && brandRaw > 0 ? brandRaw : undefined,
    // The old store opens every listing in the list view and switches to the grid
    // from the toolbar, so list is the default and ?view=grid is the override.
    view: firstValue(input.view) === "grid" ? "grid" : "list",
    attributes: (Array.isArray(input.attr) ? input.attr : [firstValue(input.attr)])
      .flatMap((value) => String(value ?? "").split(","))
      .map((value) => value.trim())
      .filter((value) => value !== ""),
  };
}

/** Query string for the current filters, with defaults left out. */
export function catalogQueryString(filters: Partial<CatalogFilters>): string {
  const params = new URLSearchParams();
  if (filters.q) params.set("q", filters.q);
  if (filters.sort && filters.sort !== "default") params.set("sort", filters.sort);
  if (filters.minPrice !== undefined) params.set("min", String(filters.minPrice));
  if (filters.maxPrice !== undefined) params.set("max", String(filters.maxPrice));
  if (filters.inStock) params.set("stock", "1");
  if (filters.brand !== undefined) params.set("brand", String(filters.brand));
  if (filters.view === "grid") params.set("view", "grid");
  if (filters.attributes && filters.attributes.length > 0) params.set("attr", filters.attributes.join(","));
  if (filters.perPage && filters.perPage !== DEFAULT_PER_PAGE) params.set("per", String(filters.perPage));
  if (filters.page && filters.page > 1) params.set("page", String(filters.page));
  return params.toString();
}

/** Path plus query string, for links and router pushes. */
export function catalogHref(pathname: string, filters: Partial<CatalogFilters>): string {
  const query = catalogQueryString(filters);
  return query ? `${pathname}?${query}` : pathname;
}
