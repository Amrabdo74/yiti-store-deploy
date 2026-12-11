/**
 * Store locales.
 *
 * Arabic is the store's own language and stays where it is: an unprefixed URL
 * renders Arabic, and /ar is the same page. English lives under /en. The
 * middleware turns the prefixed URLs into the same route tree, so the pages
 * themselves never move and Arabic keeps rendering exactly as it did.
 */
export const locales = ["ar", "en"] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = "ar";

/** Request header the middleware sets, read by the root layout and the server helpers. */
export const LOCALE_HEADER = "x-yiti-locale";

export function isLocale(value: string | undefined | null): value is Locale {
  return value === "ar" || value === "en";
}

export function normalizeLocale(value: string | undefined | null): Locale {
  return isLocale(value) ? value : defaultLocale;
}

/**
 * Where a path lives in a given locale.
 *
 * Arabic keeps the unprefixed paths it has always had, so nothing about the
 * Arabic store changes for the people reading it; English is always /en/...
 */
export function localeHref(locale: Locale, href: string): string {
  if (!href.startsWith("/") || href.startsWith("//")) return href;
  const [, first] = href.split("/");
  if (isLocale(first)) return href;
  if (locale === defaultLocale) return href;
  return href === "/" ? `/${locale}` : `/${locale}${href}`;
}

export function dirFor(locale: Locale): "rtl" | "ltr" {
  return locale === "ar" ? "rtl" : "ltr";
}
