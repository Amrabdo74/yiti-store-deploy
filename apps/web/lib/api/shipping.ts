import { apiFetch } from "./client";

export type ShippingQuote = {
  enabled: boolean;
  code: string;
  title: string;
  cost: number;
};

/** The store's own flat shipping rate, read from its settings. */
export async function getShippingQuote(params: { lang?: string } = {}): Promise<ShippingQuote> {
  return apiFetch<ShippingQuote>("/api/shipping", { query: { lang: params.lang } });
}
