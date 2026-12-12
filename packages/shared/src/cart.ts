/**
 * Cart logic.
 *
 * Pure functions and integer arithmetic: money is handled in fils (1000 fils
 * to the rial, because the store prices carry three decimals), so totals never
 * pick up floating point drift. Nothing here touches React or the browser.
 */

export const FILS_PER_RIAL = 1000;

/**
 * What the browser stores: the product and how many of it. Names, images and
 * prices are not stored, so the cart always shows the current language and the
 * current price, the way the old store does.
 */
export type CartLine = {
  productId: number;
  quantity: number;
};

export type CartItem = {
  productId: number;
  name: string;
  image: string | null;
  model: string;
  /** Unit price in rials, as stored by the catalogue. */
  price: number;
  /** Shipping weight as the catalogue stores it; missing when it is unknown. */
  weight?: number;
  quantity: number;
};

export type CartTotals = {
  itemCount: number;
  lineCount: number;
  subtotalFils: number;
  subtotal: number;
};

/** Rials to fils without floating point noise. */
export function toFils(rials: number): number {
  return Math.round(rials * FILS_PER_RIAL);
}

export function toRials(fils: number): number {
  return fils / FILS_PER_RIAL;
}

export const MAX_QUANTITY = 99;

/** Keeps a quantity inside 1..MAX_QUANTITY and integral. */
export function clampQuantity(quantity: number): number {
  if (!Number.isFinite(quantity)) return 1;
  return Math.min(MAX_QUANTITY, Math.max(1, Math.trunc(quantity)));
}

/**
 * Adds a product, or raises the quantity when it is already in the cart.
 * A missing or invalid price is rejected rather than treated as free.
 */
export function addItem(items: CartItem[], item: CartItem): CartItem[] {
  if (!Number.isFinite(item.price) || item.price < 0) return items;
  const quantity = clampQuantity(item.quantity);
  const existing = items.find((entry) => entry.productId === item.productId);

  if (existing) {
    return items.map((entry) =>
      entry.productId === item.productId
        ? { ...entry, quantity: clampQuantity(entry.quantity + quantity) }
        : entry,
    );
  }
  return [...items, { ...item, quantity }];
}

export function updateQuantity(items: CartItem[], productId: number, quantity: number): CartItem[] {
  return items.map((entry) =>
    entry.productId === productId ? { ...entry, quantity: clampQuantity(quantity) } : entry,
  );
}

export function removeItem(items: CartItem[], productId: number): CartItem[] {
  return items.filter((entry) => entry.productId !== productId);
}

export function calculateTotals(items: CartItem[]): CartTotals {
  let subtotalFils = 0;
  let itemCount = 0;

  for (const item of items) {
    const quantity = clampQuantity(item.quantity);
    subtotalFils += toFils(item.price) * quantity;
    itemCount += quantity;
  }

  return {
    itemCount,
    lineCount: items.length,
    subtotalFils,
    subtotal: toRials(subtotalFils),
  };
}

/** Defensive read of the stored lines, including carts saved in the older shape. */
export function parseStoredLines(value: unknown): CartLine[] {
  if (!Array.isArray(value)) return [];

  const seen = new Set<number>();
  return value.flatMap((entry): CartLine[] => {
    if (typeof entry !== "object" || entry === null) return [];
    const item = entry as Partial<CartItem> & { quantity?: number };
    if (typeof item.productId !== "number" || !Number.isInteger(item.productId) || item.productId <= 0) {
      return [];
    }
    if (seen.has(item.productId)) return [];
    seen.add(item.productId);
    return [
      {
        productId: item.productId,
        quantity: clampQuantity(typeof item.quantity === "number" ? item.quantity : 1),
      },
    ];
  });
}

/** Defensive read of whatever was stored in the browser. */
export function parseStoredCart(value: unknown): CartItem[] {
  if (!Array.isArray(value)) return [];

  return value.flatMap((entry): CartItem[] => {
    if (typeof entry !== "object" || entry === null) return [];
    const item = entry as Partial<CartItem>;
    if (
      typeof item.productId !== "number" ||
      typeof item.name !== "string" ||
      typeof item.price !== "number" ||
      !Number.isFinite(item.price) ||
      item.price < 0
    ) {
      return [];
    }
    return [
      {
        productId: item.productId,
        name: item.name,
        image: typeof item.image === "string" ? item.image : null,
        model: typeof item.model === "string" ? item.model : "",
        price: item.price,
        quantity: clampQuantity(typeof item.quantity === "number" ? item.quantity : 1),
      },
    ];
  });
}
