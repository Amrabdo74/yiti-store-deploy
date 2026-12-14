"use client";

import { useEffect, useRef, useState } from "react";
import { useCurrency } from "./currency-provider";

/**
 * The old header's currency picker: a coin, then the country and the code
 * («OMAN OMR») opening the store's currencies. The choice is remembered.
 */
export function CurrencySwitcher({ tone = "dark" }: { tone?: "dark" | "light" }) {
  const { currencies, current, setCode } = useCurrency();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const close = (event: MouseEvent) => {
      if (box.current && !box.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  if (currencies.length <= 1) return null;

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-haspopup="listbox"
        aria-expanded={open}
        title={current.title}
        className={
          tone === "dark"
            ? "flex h-11 items-center gap-1.5 rounded-[var(--radius-control)] px-2 text-white/85 transition-colors hover:bg-white/10 hover:text-white"
            : "flex h-11 items-center gap-1.5 rounded-[var(--radius-control)] px-2 text-ink-soft hover:text-ink"
        }
      >
        <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className="h-5 w-5">
          <circle cx="10" cy="10" r="7" stroke="currentColor" strokeWidth="1.5" />
          <path d="M10 6.5v7M8 8.5h3.2a1.4 1.4 0 010 2.8H8.6" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
        </svg>
        <span className="whitespace-nowrap text-xs uppercase" dir="ltr">
          {current.title} {current.code}
        </span>
      </button>
      {open ? (
        <ul
          role="listbox"
          className="absolute end-0 z-50 mt-1 w-44 overflow-hidden rounded-[var(--radius-control)] border border-line bg-surface py-1 text-sm shadow-lg"
        >
          {currencies.map((entry) => (
            <li key={entry.code}>
              <button
                type="button"
                role="option"
                aria-selected={entry.code === current.code}
                onClick={() => {
                  setCode(entry.code);
                  setOpen(false);
                }}
                className={
                  entry.code === current.code
                    ? "flex w-full items-center justify-between gap-2 bg-brand-50 px-3 py-2 text-start font-medium text-brand-800"
                    : "flex w-full items-center justify-between gap-2 px-3 py-2 text-start text-ink-soft hover:bg-canvas"
                }
              >
                <span>{entry.title}</span>
                <span className="text-xs text-muted" dir="ltr">
                  {entry.code}
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
