"use client";

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { StoreCurrency } from "@/lib/api/currencies";

const KEY = "yiti-currency";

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
  children,
}: {
  currencies: StoreCurrency[];
  children: ReactNode;
}) {
  const list = currencies.length > 0 ? currencies : [FALLBACK];
  const [code, setCode] = useState(list[0].code);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(KEY);
      if (saved && list.some((entry) => entry.code === saved)) setCode(saved);
    } catch {
      // No storage: the store stays on the base currency.
    }
    setReady(true);
  }, [list]);

  const value = useMemo<CurrencyContextValue>(() => {
    const current = list.find((entry) => entry.code === code) ?? list[0];
    return {
      currencies: list,
      current,
      ready,
      setCode: (next: string) => {
        setCode(next);
        try {
          window.localStorage.setItem(KEY, next);
        } catch {
          // The switch still works for this page.
        }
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
