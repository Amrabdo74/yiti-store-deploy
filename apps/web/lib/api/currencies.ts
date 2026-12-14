import { apiFetch } from "./client";

/** One of the store's currencies, exactly as the old store's table holds it. */
export type StoreCurrency = {
  code: string;
  title: string;
  symbolLeft: string;
  symbolRight: string;
  decimalPlace: number;
  /** How many units of this currency one unit of the base (OMR) is worth. */
  value: number;
};

export async function listCurrencies(): Promise<StoreCurrency[]> {
  try {
    return await apiFetch<StoreCurrency[]>("/api/currencies");
  } catch {
    // A store that cannot read its currency table still shows prices in OMR.
    return [];
  }
}
