/**
 * Absolute addresses for the crawler-facing files.
 *
 * The store's own address is configuration, because the same code runs on the
 * temporary host and later on the real domain:
 *
 *   NEXT_PUBLIC_SITE_URL=https://yitistore.com
 *
 * With nothing set it falls back to the host the store is published on today,
 * so robots.txt and the sitemap never point at an address that does not serve
 * them.
 */
const FALLBACK_SITE_URL = "https://evident-lightpink-goldfinch-67.hostingersite.com";

export function siteUrl(): string {
  const configured = (process.env.NEXT_PUBLIC_SITE_URL ?? "").trim();
  return (configured || FALLBACK_SITE_URL).replace(/\/+$/, "");
}

/**
 * The address a page is indexed under.
 *
 * Arabic keeps the unprefixed URL the old store has always had (the rewrite
 * happens internally), English lives under /en. Anything that is not a page
 * people should land on from a search result (the cart, the checkout, the
 * account, the dashboard) is excluded in robots.txt instead.
 */
export function canonicalFor(locale: string, path: string): string {
  const clean = path === "" || path === "/" ? "" : path.startsWith("/") ? path : `/${path}`;
  return locale === "ar" ? `${siteUrl()}${clean || "/"}` : `${siteUrl()}/en${clean}`;
}
