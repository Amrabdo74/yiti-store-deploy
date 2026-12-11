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
  return apiFetch<Paginated<ProductCard>>("/api/products", { query: { ...params } });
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
