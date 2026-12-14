"use client";

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { StoreCurrency } from "@/lib/api/currencies";

const KEY = "yiti-currency";
/** The same pick, readable by the server so the first paint is already in the right currency. */
const COOKIE = "yiti_currency";

function remember(code: string): void {
  try {
    window.localStorage.setItem(KEY, code);
  } catch {
    // The switch still works for this page.
  }
  try {
    document.cookie = `${COOKIE}=${code}; path=/; max-age=31536000; samesite=lax`;
  } catch {
    // Without cookies the page keeps the pick from localStorage after hydration.
  }
}

type CurrencyContextValue = {
  currencies: StoreCurrency[];
  current: StoreCurrency;
  setCode: (code: string) => void;
  /** A base price in OMR turned into the chosen currency, symbol and all. */
  format: (value: number, locale?: string | null) => string;
  ready: boolean;
};

const FALLBACK: StoreCurrency = {
  code: "OMR",
  title: "Oman",
  symbolLeft: "",
  symbolRight: " OMR",
  decimalPlace: 3,
  value: 1,
};

const CurrencyContext = createContext<CurrencyContextValue | null>(null);

/**
 * The header's currency choice.
 *
 * Prices arrive from the catalogue in the base currency (OMR). The old store
 * converts with the rate in its own currency table and prints the currency's own
 * decimals with its symbol on the side that table says. The pick is remembered in
 * localStorage under yiti-currency, so it survives a reload and a new page.
 */
export function CurrencyProvider({
  currencies,
  initialCode,
  children,
}: {
  currencies: StoreCurrency[];
  initialCode?: string | null;
  children: ReactNode;
}) {
  const list = currencies.length > 0 ? currencies : [FALLBACK];
  // The server hands in the pick it read from the cookie, so the markup it sends
  // already carries the customer's currency. Prices used to print the base
  // currency until hydration, which showed a wrong price on a slow load.
  const first = list.find((entry) => entry.code === initialCode)?.code ?? list[0].code;
  const [code, setCode] = useState(first);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(KEY);
      if (saved && saved !== code && list.some((entry) => entry.code === saved)) {
        // A pick made before the cookie existed: keep it and write the cookie so
        // the server renders it from now on.
        setCode(saved);
        remember(saved);
      }
    } catch {
      // No storage: the store keeps the currency the server rendered.
    }
    setReady(true);
  }, [list, code]);

  const value = useMemo<CurrencyContextValue>(() => {
    const current = list.find((entry) => entry.code === code) ?? list[0];
    return {
      currencies: list,
      current,
      ready,
      setCode: (next: string) => {
        setCode(next);
        remember(next);
      },
      format: (amount: number, locale?: string | null) => {
        const converted = amount * current.value;
        const digits = current.decimalPlace;
        const number = new Intl.NumberFormat(locale === "en" ? "en-GB" : "ar-OM-u-nu-latn", {
          minimumFractionDigits: digits,
          maximumFractionDigits: digits,
        }).format(converted);
        return `${current.symbolLeft}${number}${current.symbolRight}`;
      },
    };
  }, [code, list, ready]);

  return <CurrencyContext.Provider value={value}>{children}</CurrencyContext.Provider>;
}

export function useCurrency(): CurrencyContextValue {
  const value = useContext(CurrencyContext);
  if (!value) throw new Error("useCurrency must be used inside CurrencyProvider");
  return value;
}
