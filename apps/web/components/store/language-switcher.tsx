"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/cn";
import { useLocale } from "@/lib/i18n/context";
import Link from "next/link";
import type { Locale } from "@/lib/i18n/config";

const OPTIONS: { locale: Locale; label: string }[] = [
  { locale: "ar", label: "العربية" },
  { locale: "en", label: "English" },
];

/**
 * Two-state language switch: the same page in the other language.
 *
 * The path is kept and only the locale changes, so a shopper reading a category
 * stays in that category.
 */
export function LanguageSwitcher({
  className,
  tone = "light",
  variant = "pill",
}: {
  className?: string;
  /** The footer sits on the dark green brand colour, so it needs its own contrast. */
  tone?: "light" | "dark";
  /** "menu" is the header's own entry: the current language, opening the rest. */
  variant?: "pill" | "menu";
}) {
  const locale = useLocale();
  const pathname = usePathname() || "/";
  const rest = pathname.replace(/^\/(ar|en)(?=\/|$)/, "") || "/";
  // Absolute targets, built here and not re-prefixed: Arabic keeps its own
  // unprefixed paths and English lives under /en, so switching away from /en
  // actually leaves /en.
  const hrefFor = (next: Locale) => {
    if (next === "ar") return rest;
    return rest === "/" ? "/en" : `/en${rest}`;
  };

  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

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

  if (variant === "menu") {
    const current = OPTIONS.find((option) => option.locale === locale) ?? OPTIONS[0];
    return (
      <div ref={box} className={cn("relative", className)}>
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
          aria-haspopup="menu"
          aria-label="اللغة"
          className={cn(
            "flex items-center gap-1.5 rounded-[var(--radius-control)] px-2.5 py-2 text-sm transition-colors",
            tone === "dark" ? "text-white/85 hover:bg-white/10 hover:text-white" : "text-ink-soft hover:bg-canvas hover:text-ink",
          )}
        >
          <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className="h-4 w-4">
            <circle cx="10" cy="10" r="7" stroke="currentColor" strokeWidth="1.4" />
            <path d="M3 10h14M10 3c2 2.2 2 11.8 0 14M10 3c-2 2.2-2 11.8 0 14" stroke="currentColor" strokeWidth="1.4" />
          </svg>
          <span className="whitespace-nowrap">{current.label}</span>
          <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className="h-3.5 w-3.5 opacity-70">
            <path d="M5.5 8l4.5 4.5L14.5 8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        {open ? (
          <div
            role="menu"
            className="absolute end-0 top-full z-50 mt-2 w-40 rounded-[var(--radius-card)] border border-line bg-surface p-1.5 shadow-xl"
          >
            {OPTIONS.map((option) => {
              const active = option.locale === locale;
              return (
                <Link
                  key={option.locale}
                  href={hrefFor(option.locale)}
                  hrefLang={option.locale}
                  aria-current={active ? "true" : undefined}
                  onClick={() => setOpen(false)}
                  className={cn(
                    "block rounded-[var(--radius-control)] px-3 py-2 text-sm transition-colors",
                    active ? "bg-brand-50 font-semibold text-brand-800" : "text-ink-soft hover:bg-canvas hover:text-ink",
                  )}
                >
                  {option.label}
                </Link>
              );
            })}
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <div
      className={cn(
        "inline-flex w-fit items-center rounded-[var(--radius-control)] border p-0.5",
        tone === "dark" ? "border-white/25 bg-white/10" : "border-line bg-canvas",
        className,
      )}
      role="group"
      aria-label="اللغة"
    >
      {OPTIONS.map((option) => {
        const active = option.locale === locale;
        return (
          <Link
            key={option.locale}
            href={hrefFor(option.locale)}
            hrefLang={option.locale}
            aria-current={active ? "true" : undefined}
            className={cn(
              "rounded-[calc(var(--radius-control)-2px)] px-3 py-1.5 text-xs font-medium transition-colors",
              tone === "dark"
                ? active
                  ? "bg-white text-brand-900 shadow-sm"
                  : "text-white/70 hover:text-white"
                : active
                  ? "bg-surface text-ink shadow-sm"
                  : "text-muted hover:text-ink",
            )}
          >
            {option.label}
          </Link>
        );
      })}
    </div>
  );
}
