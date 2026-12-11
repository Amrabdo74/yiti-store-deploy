"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";

const WISHLIST_KEY = "yiti-wishlist-v1";
const COMPARE_KEY = "yiti-compare-v1";
/** The old store compares four products at a time; more turns into a wall of columns. */
export const COMPARE_LIMIT = 4;

/**
 * The shopper's wishlist and compare list.
 *
 * Both hold product ids only, kept in this browser. Names, prices and pictures
 * are read from the catalogue when the page opens, so a price change or a
 * language switch is never hidden behind a stored copy — the same rule the cart
 * follows.
 */
type SavedContextValue = {
  wishlist: number[];
  compare: number[];
  ready: boolean;
  inWishlist: (id: number) => boolean;
  inCompare: (id: number) => boolean;
  toggleWishlist: (id: number) => void;
  toggleCompare: (id: number) => void;
  removeWishlist: (id: number) => void;
  removeCompare: (id: number) => void;
  clearCompare: () => void;
};

const SavedContext = createContext<SavedContextValue | null>(null);

function read(key: string): number[] {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((value): value is number => typeof value === "number" && Number.isInteger(value) && value > 0);
  } catch {
    // A corrupt entry just means an empty list.
    return [];
  }
}

function persist(key: string, ids: number[]) {
  try {
    window.localStorage.setItem(key, JSON.stringify(ids));
  } catch {
    // Private mode or a full quota: the list still works for this page view.
  }
}

export function SavedProvider({ children }: { children: React.ReactNode }) {
  const [wishlist, setWishlist] = useState<number[]>([]);
  const [compare, setCompare] = useState<number[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setWishlist(read(WISHLIST_KEY));
    setCompare(read(COMPARE_KEY));
    setReady(true);
    // Another tab adding a product keeps this one in step.
    const sync = (event: StorageEvent) => {
      if (event.key === WISHLIST_KEY) setWishlist(read(WISHLIST_KEY));
      if (event.key === COMPARE_KEY) setCompare(read(COMPARE_KEY));
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);

  /**
   * Every change reads the current list from the state itself rather than from
   * the render it was created in, so two quick taps on two different products
   * both land instead of the second overwriting the first.
   */
  const value = useMemo<SavedContextValue>(() => {
    const change = (key: string, setter: React.Dispatch<React.SetStateAction<number[]>>, step: (list: number[]) => number[]) => {
      setter((current) => {
        const next = step(current);
        persist(key, next);
        return next;
      });
    };

    const toggle = (id: number) => (list: number[]) =>
      list.includes(id) ? list.filter((entry) => entry !== id) : [...list, id];

    return {
      wishlist,
      compare,
      ready,
      inWishlist: (id) => wishlist.includes(id),
      inCompare: (id) => compare.includes(id),
      toggleWishlist: (id) => change(WISHLIST_KEY, setWishlist, toggle(id)),
      toggleCompare: (id) =>
        change(COMPARE_KEY, setCompare, (list) => {
          if (list.includes(id)) return list.filter((entry) => entry !== id);
          return list.length >= COMPARE_LIMIT ? list : [...list, id];
        }),
      removeWishlist: (id) => change(WISHLIST_KEY, setWishlist, (list) => list.filter((entry) => entry !== id)),
      removeCompare: (id) => change(COMPARE_KEY, setCompare, (list) => list.filter((entry) => entry !== id)),
      clearCompare: () => change(COMPARE_KEY, setCompare, () => []),
    };
  }, [wishlist, compare, ready]);

  return <SavedContext.Provider value={value}>{children}</SavedContext.Provider>;
}

export function useSaved(): SavedContextValue {
  const context = useContext(SavedContext);
  if (!context) throw new Error("useSaved must be used inside SavedProvider");
  return context;
}
