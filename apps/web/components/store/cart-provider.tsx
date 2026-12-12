"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import {
  calculateTotals,
  clampQuantity,
  parseStoredLines,
  type CartItem,
  type CartLine,
  type CartTotals,
} from "@yiti/shared";
import { useLocale } from "@/lib/i18n/context";

const STORAGE_KEY = "yiti-cart-v2";
/** Carts saved before the switch to ids only; read once, then rewritten. */
const LEGACY_KEY = "yiti-cart-v1";

/**
 * The cart holds product ids and quantities, nothing else. Names, images and
 * prices are read from the catalogue in the language being browsed, so an item
 * added on the English store shows its Arabic name on the Arabic one, and a
 * price change is never hidden behind a stored copy. That is how the old store
 * behaves too.
 */
type CartContextValue = {
  items: CartItem[];
  totals: CartTotals;
  ready: boolean;
  add: (item: CartItem) => void;
  setQuantity: (productId: number, quantity: number) => void;
  remove: (productId: number) => void;
  clear: () => void;
};

type Details = Record<number, Omit<CartItem, "quantity">>;

const CartContext = createContext<CartContextValue | null>(null);

function readStoredLines(): CartLine[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY) ?? window.localStorage.getItem(LEGACY_KEY);
    return raw ? parseStoredLines(JSON.parse(raw)) : [];
  } catch {
    // A corrupt entry just means an empty cart.
    return [];
  }
}

function persist(lines: CartLine[]) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(lines));
    window.localStorage.removeItem(LEGACY_KEY);
  } catch {
    // Private mode or a full quota: the cart still works for this page view.
  }
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const locale = useLocale();
  const [lines, setLines] = useState<CartLine[]>([]);
  const [details, setDetails] = useState<Details>({});
  const [loaded, setLoaded] = useState(false);
  const [fetched, setFetched] = useState(false);

  useEffect(() => {
    setLines(readStoredLines());
    setLoaded(true);
  }, []);

  const ids = useMemo(() => lines.map((line) => line.productId), [lines]);
  const idKey = ids.join(",");

  useEffect(() => {
    if (!loaded) return;
    if (ids.length === 0) {
      setDetails({});
      setFetched(true);
      return;
    }

    let cancelled = false;
    setFetched(false);
    fetch(`/api/cart-products?ids=${idKey}&lang=${locale}`, { cache: "no-store" })
      .then((response) => (response.ok ? response.json() : { items: [] }))
      .then((body: { items: { id: number; name: string; image: string | null; model: string; price: number; weight?: number }[] }) => {
        if (cancelled) return;
        const next: Details = {};
        for (const item of body.items ?? []) {
          next[item.id] = { productId: item.id, name: item.name, image: item.image, model: item.model, price: item.price, weight: item.weight ?? 0 };
        }
        setDetails(next);
        setFetched(true);
      })
      .catch(() => {
        if (!cancelled) setFetched(true);
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, idKey, locale]);

  const writeLines = useCallback((next: CartLine[]) => {
    setLines(next);
    persist(next);
  }, []);

  const add = useCallback(
    (item: CartItem) => {
      const quantity = clampQuantity(item.quantity);
      // The known details carry the row until the catalogue answers, so the
      // cart badge and totals are right immediately.
      setDetails((current) => ({
        ...current,
        [item.productId]: {
          productId: item.productId,
          name: item.name,
          image: item.image,
          model: item.model,
          price: item.price,
        },
      }));
      const existing = lines.find((line) => line.productId === item.productId);
      writeLines(
        existing
          ? lines.map((line) =>
              line.productId === item.productId
                ? { ...line, quantity: clampQuantity(line.quantity + quantity) }
                : line,
            )
          : [...lines, { productId: item.productId, quantity }],
      );
    },
    [lines, writeLines],
  );

  const setQuantity = useCallback(
    (productId: number, quantity: number) => {
      writeLines(
        lines.map((line) => (line.productId === productId ? { ...line, quantity: clampQuantity(quantity) } : line)),
      );
    },
    [lines, writeLines],
  );

  const remove = useCallback(
    (productId: number) => writeLines(lines.filter((line) => line.productId !== productId)),
    [lines, writeLines],
  );

  const clear = useCallback(() => writeLines([]), [writeLines]);

  // A line whose product is gone from the catalogue is dropped from the view
  // rather than shown with a stale name and price.
  const items = useMemo<CartItem[]>(
    () =>
      lines.flatMap((line): CartItem[] => {
        const detail = details[line.productId];
        return detail ? [{ ...detail, quantity: line.quantity }] : [];
      }),
    [lines, details],
  );

  const totals = useMemo(() => calculateTotals(items), [items]);
  const ready = loaded && fetched;

  const value = useMemo<CartContextValue>(
    () => ({ items, totals, ready, add, setQuantity, remove, clear }),
    [items, totals, ready, add, setQuantity, remove, clear],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const context = useContext(CartContext);
  if (!context) throw new Error("useCart must be used inside CartProvider");
  return context;
}
