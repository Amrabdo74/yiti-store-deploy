"use client";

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
}: {
  className?: string;
  /** The footer sits on the dark green brand colour, so it needs its own contrast. */
  tone?: "light" | "dark";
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
