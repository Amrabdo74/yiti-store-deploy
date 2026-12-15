import type { Paginated, ProductCard, ProductDetail, ProductSort, ReviewItem } from "@yiti/shared";
import { ApiError, apiFetch } from "./client";

export type ProductListParams = {
  languageId?: number;
  /** Store language code ("ar" or "en"); wins over languageId when the API knows it. */
  lang?: string;
  page?: number;
  perPage?: number;
  categoryId?: number;
  manufacturerId?: number;
  search?: string;
  minPrice?: number;
  maxPrice?: number;
  inStock?: boolean;
  sort?: ProductSort;
  /** Narrow to these brands, and to these "attributeId:text" values. */
  brandIds?: number[];
  attributeValues?: string[];
  subcategoryId?: number;
  /** Ask for the short description the list view shows. */
  view?: "grid" | "list";
  /** The old store's «ابحث في الوصف» switch: descriptions are only searched when it is on. */
  searchInDescription?: boolean;
};

/** Products with a discount running now, biggest saving first. */
export async function listOffers(params: {
  languageId: number;
  page?: number;
  perPage?: number;
}): Promise<Paginated<ProductCard>> {
  return apiFetch<Paginated<ProductCard>>("/api/products/offers", { query: { ...params } });
}

export async function listProducts(params: ProductListParams): Promise<Paginated<ProductCard>> {
  return apiFetch<Paginated<ProductCard>>("/api/products", { query: { ...params, facets: 0 } });
}

/** The counts the listing shows beside each filter, from the same request. */
export type ProductFacets = {
  brands: { id: number; name: string; image: string | null; count: number }[];
  attributes: { id: number; name: string; values: { text: string; count: number }[] }[];
  subcategories: { id: number; name: string; image: string | null; count: number }[];
};

export type ProductListWithFacets = Paginated<ProductCard> & { facets: ProductFacets };

export async function listProductsWithFacets(params: ProductListParams): Promise<ProductListWithFacets> {
  return apiFetch<ProductListWithFacets>("/api/products", { query: { ...params } });
}

export async function searchProducts(
  params: Omit<ProductListParams, "search"> & { term: string },
): Promise<Paginated<ProductCard>> {
  const { term, ...rest } = params;
  return apiFetch<Paginated<ProductCard>>("/api/products", { query: { ...rest, search: term } });
}

export async function getProduct(
  id: number,
  params: { languageId: number; storeId?: number; lang?: string },
): Promise<ProductDetail | null> {
  try {
    return await apiFetch<ProductDetail>(`/api/products/${id}`, {
      query: { languageId: params.languageId, lang: params.lang },
    });
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
}

/** Cards for a set of ids, in the language asked for (the cart's hydration). */
export async function getProductsByIds(
  ids: number[],
  params: { languageId?: number; lang?: string },
): Promise<ProductCard[]> {
  if (ids.length === 0) return [];
  return apiFetch<ProductCard[]>("/api/products/batch", {
    query: { ids: ids.join(","), languageId: params.languageId, lang: params.lang },
  });
}

/** The products the store links to this one, in the store's own order. */
/** The shop's bestsellers — what the old product page's side block lists. */
export async function getBestsellers(params: { languageId: number; lang?: string; limit?: number }): Promise<ProductCard[]> {
  try {
    return await apiFetch<ProductCard[]>("/api/products/bestsellers", { query: { ...params } });
  } catch (error) {
    // The block is an extra: a failure there must not take the product down.
    if (error instanceof ApiError) return [];
    throw error;
  }
}

export async function getRelatedProducts(
  productId: number,
  params: { languageId: number; lang?: string; limit?: number },
): Promise<ProductCard[]> {
  try {
    return await apiFetch<ProductCard[]>(`/api/products/${productId}/related`, { query: { ...params } });
  } catch (error) {
    // The block is an extra: a failure there must not take the product down.
    if (error instanceof ApiError) return [];
    throw error;
  }
}

export async function getProductReviews(
  productId: number,
  params: { page?: number; perPage?: number } = {},
): Promise<Paginated<ReviewItem>> {
  return apiFetch<Paginated<ReviewItem>>(`/api/products/${productId}/reviews`, { query: { ...params } });
}
