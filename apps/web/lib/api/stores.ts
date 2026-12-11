import type { Paginated, ProductCard } from "@yiti/shared";
import { ApiError, apiFetch } from "./client";

/** A shop as the shops list shows it. */
export type StoreListing = {
  id: number;
  name: string;
  logo: string | null;
  banner: string | null;
  city: string;
  area: string;
  country: string;
};

export type StorePage = StoreListing & {
  description: string;
  email: string;
  phone: string;
  shippingPolicy: string;
  returnPolicy: string;
  social: {
    facebook: string | null;
    instagram: string | null;
    twitter: string | null;
    whatsapp: string | null;
    website: string | null;
  };
  timings: { day: string; open: string; close: string }[];
  productCount: number;
};

export async function listStores(params: {
  q?: string;
  page?: number;
  perPage?: number;
}): Promise<{ items: StoreListing[]; total: number }> {
  return apiFetch<{ items: StoreListing[]; total: number }>("/api/stores", { query: { ...params } });
}

export async function getStore(id: number): Promise<StorePage | null> {
  try {
    return await apiFetch<StorePage>(`/api/stores/${id}`);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
}

export async function listStoreProducts(
  id: number,
  params: { languageId: number; lang?: string; page?: number; perPage?: number; sort?: string; inStock?: boolean },
): Promise<Paginated<ProductCard>> {
  return apiFetch<Paginated<ProductCard>>(`/api/stores/${id}/products`, { query: { ...params } });
}
