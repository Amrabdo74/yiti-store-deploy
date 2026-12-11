"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useSyncExternalStore } from "react";
import {
  addItem,
  calculateTotals,
  parseStoredCart,
  removeItem,
  updateQuantity,
  type CartItem,
  type CartTotals,
} from "@yiti/shared";

const STORAGE_KEY = "yiti-cart-v1";

/**
 * The cart is a small external store rather than component state: the header
 * badge, the cart page and the checkout page all read the same source, and it
 * survives reloads through localStorage. Server rendering sees an empty cart
 * and React swaps in the stored one on the client.
 */
type CartState = { items: CartItem[]; ready: boolean };

const SERVER_STATE: CartState = { items: [], ready: false };

let state: CartState = SERVER_STATE;
let loaded = false;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

function persist(items: CartItem[]) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Private mode or a full quota: the cart still works for this page view.
  }
}

function setItems(items: CartItem[]) {
  state = { items, ready: true };
  if (typeof window !== "undefined") persist(items);
  emit();
}

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;

  let items: CartItem[] = [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) items = parseStoredCart(JSON.parse(raw));
  } catch {
    // A corrupt entry just means an empty cart.
  }
  state = { items, ready: true };
  emit();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  load();
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): CartState {
  return state;
}

function getServerSnapshot(): CartState {
  return SERVER_STATE;
}

type CartContextValue = {
  items: CartItem[];
  totals: CartTotals;
  ready: boolean;
  add: (item: CartItem) => void;
  setQuantity: (productId: number, quantity: number) => void;
  remove: (productId: number) => void;
  clear: () => void;
};

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const snapshot = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  useEffect(() => {
    load();
  }, []);

  const add = useCallback((item: CartItem) => setItems(addItem(state.items, item)), []);
  const setQuantity = useCallback(
    (productId: number, quantity: number) => setItems(updateQuantity(state.items, productId, quantity)),
    [],
  );
  const remove = useCallback((productId: number) => setItems(removeItem(state.items, productId)), []);
  const clear = useCallback(() => setItems([]), []);

  const totals = useMemo(() => calculateTotals(snapshot.items), [snapshot.items]);

  const value = useMemo<CartContextValue>(
    () => ({
      items: snapshot.items,
      totals,
      ready: snapshot.ready,
      add,
      setQuantity,
      remove,
      clear,
    }),
    [snapshot.items, snapshot.ready, totals, add, setQuantity, remove, clear],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const context = useContext(CartContext);
  if (!context) throw new Error("useCart must be used inside CartProvider");
  return context;
}
