import { siteConfig } from "./site";

/**
 * Prices are OMR with three decimals. The storefront shows Latin digits, which
 * is what Omani shoppers expect on a price tag, even in the Arabic interface.
 */
const priceFormatter = new Intl.NumberFormat("en-OM", {
  minimumFractionDigits: 3,
  maximumFractionDigits: 3,
});

export function formatPrice(value: number): string {
  return `${priceFormatter.format(value)} ${siteConfig.currencyLabel}`;
}

export function formatDate(value: Date | string): string {
  return new Intl.DateTimeFormat("ar-OM-u-nu-latn", {
    year: "numeric",
    month: "long",
    day: "numeric",
  }).format(typeof value === "string" ? new Date(value) : value);
}

/** Trim HTML to a plain sentence for cards and meta descriptions. */
export function plainText(html: string, maxLength = 160): string {
  const text = html
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return text.length > maxLength ? text.slice(0, maxLength - 1).trimEnd() + "…" : text;
}
