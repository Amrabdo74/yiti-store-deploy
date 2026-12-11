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

export async function getProductReviews(
  productId: number,
  params: { page?: number; perPage?: number } = {},
): Promise<Paginated<ReviewItem>> {
  return apiFetch<Paginated<ReviewItem>>(`/api/products/${productId}/reviews`, { query: { ...params } });
}
