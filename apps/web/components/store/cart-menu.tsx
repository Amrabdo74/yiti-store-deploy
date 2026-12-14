"use client";

import { useEffect, useRef, useState } from "react";
import { LocaleLink } from "@/lib/i18n/link";
import { useLocale, useT } from "@/lib/i18n/context";
import { formatPrice } from "@/lib/format";
import { useCurrency } from "./currency-provider";
import { useCart } from "./cart-provider";

/**
 * The header's cart entry, with its own panel.
 *
 * The old bar showed the cart as a dropdown: the count and the running total
 * first, then the way in. The link still goes to the cart page, so a shopper who
 * does not want the panel is not slowed down by it.
 */
export function CartMenu() {
  const t = useT();
  const locale = useLocale();
  const currency = useCurrency();
  const { totals, ready } = useCart();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const count = totals.itemCount;

  useEffect(() => {
    if (!open) return;
    const onDown = (event: MouseEvent) => {
      if (box.current && !box.current.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={ready ? `السلة، ${count} قطعة` : "السلة"}
        className="relative flex h-11 w-11 items-center justify-center rounded-[var(--radius-control)] text-white/85 transition-colors hover:bg-white/10 hover:text-white"
      >
        <span className="relative inline-flex">
          <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className="h-5 w-5">
            <path
              d="M3 5h2l1.6 8.2a1 1 0 001 .8h6.9a1 1 0 001-.8L17 7H6"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle cx="8.5" cy="16.5" r="1" fill="currentColor" />
            <circle cx="14.5" cy="16.5" r="1" fill="currentColor" />
          </svg>
          {ready && count > 0 ? (
            <span className="pointer-events-none absolute -end-2 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-white px-1 text-[10px] font-semibold leading-none text-brand-900 shadow-sm">
              {count > 99 ? "99+" : count}
            </span>
          ) : null}
        </span>
      </button>

      {open ? (
        <div
          role="menu"
          className="absolute end-0 top-full z-50 mt-2 w-64 rounded-[var(--radius-card)] border border-line bg-surface p-3 text-ink shadow-xl"
        >
          <p className="text-sm font-semibold text-ink">{t("السلة")}</p>
          <p className="mt-1 text-xs text-muted">
            {ready
              ? count === 0
                ? t("السلة فاضية.")
                : `${count} ${t("قطعة")} · ${currency.format(totals.subtotal, locale)}`
              : t("بيتحمّل…")}
          </p>
          <div className="mt-3 flex flex-col gap-2">
            <LocaleLink
              href="/cart"
              onClick={() => setOpen(false)}
              className="rounded-[var(--radius-control)] border border-line px-3 py-2 text-center text-sm text-ink-soft hover:bg-canvas"
            >
              {t("عرض السلة")}
            </LocaleLink>
            <LocaleLink
              href="/checkout"
              onClick={() => setOpen(false)}
              className="rounded-[var(--radius-control)] bg-brand-800 px-3 py-2 text-center text-sm text-white"
            >
              {t("إتمام الشراء")}
            </LocaleLink>
          </div>
        </div>
      ) : null}
    </div>
  );
}
