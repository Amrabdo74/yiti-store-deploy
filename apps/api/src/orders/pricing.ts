import { FILS_PER_RIAL, toFils } from "@yiti/shared";

/**
 * Turning a cart into an order, as plain functions.
 *
 * Prices never come from the browser: the client sends product ids and
 * quantities, the server reads the catalogue and this module prices the order
 * from those rows. Anything missing or unpriced is reported, not guessed.
 */

export type CartRequest = { productId: number; quantity: number };

export type CatalogRow = { id: number; name: string; model: string; price: number; inStock: boolean };

export type OrderLineDraft = {
  productId: number;
  name: string;
  model: string;
  quantity: number;
  priceFils: number;
  totalFils: number;
};

export type PricedOrder = {
  lines: OrderLineDraft[];
  subtotalFils: number;
  problems: string[];
};

export function parseCartRequest(value: unknown): CartRequest[] {
  if (!Array.isArray(value)) return [];

  const seen = new Map<number, number>();
  for (const entry of value) {
    if (typeof entry !== "object" || entry === null) continue;
    const candidate = entry as Partial<CartRequest>;
    if (typeof candidate.productId !== "number" || !Number.isInteger(candidate.productId)) continue;
    if (candidate.productId <= 0) continue;

    const quantity =
      typeof candidate.quantity === "number" && Number.isFinite(candidate.quantity)
        ? Math.min(99, Math.max(1, Math.trunc(candidate.quantity)))
        : 1;

    seen.set(candidate.productId, Math.min(99, (seen.get(candidate.productId) ?? 0) + quantity));
  }

  return [...seen.entries()].map(([productId, quantity]) => ({ productId, quantity }));
}

/**
 * Prices a cart from catalogue rows. A product that no longer exists, or is
 * out of stock, makes the order invalid rather than silently dropping a line.
 */
export function priceCart(requests: CartRequest[], catalog: CatalogRow[]): PricedOrder {
  const byId = new Map(catalog.map((row) => [row.id, row]));
  const lines: OrderLineDraft[] = [];
  const problems: string[] = [];

  for (const request of requests) {
    const row = byId.get(request.productId);
    if (!row) {
      problems.push(`المنتج ${request.productId} مش موجود في المتجر.`);
      continue;
    }
    if (!row.inStock) {
      problems.push(`"${row.name}" غير متوفر حاليًا.`);
      continue;
    }
    if (!Number.isFinite(row.price) || row.price < 0) {
      problems.push(`سعر "${row.name}" غير صالح.`);
      continue;
    }

    const priceFils = toFils(row.price);
    lines.push({
      productId: row.id,
      name: row.name,
      model: row.model,
      quantity: request.quantity,
      priceFils,
      totalFils: priceFils * request.quantity,
    });
  }

  const subtotalFils = lines.reduce((sum, line) => sum + line.totalFils, 0);
  if (lines.length === 0 && problems.length === 0) problems.push("السلة فاضية.");

  return { lines, subtotalFils, problems };
}

/** The rows the store writes to oc_order_total. */
export function totalRows(subtotalFils: number): { code: string; title: string; value: number }[] {
  return [
    { code: "sub_total", title: "الإجمالي الفرعي", value: subtotalFils / FILS_PER_RIAL },
    { code: "total", title: "الإجمالي", value: subtotalFils / FILS_PER_RIAL },
  ];
}
