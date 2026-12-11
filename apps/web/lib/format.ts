import { siteConfig } from "./site";

/**
 * Money display.
 *
 * The amount always comes from the catalogue; only the currency it is printed
 * in is configuration. The old store showed OMR, while Amr's catalogue is
 * priced in EGP and that decision is still open, so the currency can be
 * switched from the environment without touching code:
 *
 *   NEXT_PUBLIC_CURRENCY_CODE=EGP
 *   NEXT_PUBLIC_CURRENCY_LABEL=ج.م
 *   NEXT_PUBLIC_CURRENCY_DECIMALS=2
 *
 * With nothing set, it renders exactly like the old store (OMR, three
 * decimals, Latin digits).
 */
const KNOWN_DECIMALS: Record<string, number> = {
  OMR: 3,
  KWD: 3,
  BHD: 3,
  JOD: 3,
  IQD: 3,
  LYD: 3,
  EGP: 2,
  SAR: 2,
  AED: 2,
  QAR: 2,
  USD: 2,
  EUR: 2,
  GBP: 2,
};

export const currencyCode = (
  process.env.NEXT_PUBLIC_CURRENCY_CODE?.trim() || siteConfig.currency
).toUpperCase();

export const currencyLabel =
  process.env.NEXT_PUBLIC_CURRENCY_LABEL?.trim() || siteConfig.currencyLabel;

const decimalsEnv = process.env.NEXT_PUBLIC_CURRENCY_DECIMALS?.trim() ?? "";
const configuredDecimals = decimalsEnv === "" ? null : Number(decimalsEnv);
const fractionDigits =
  configuredDecimals !== null &&
  Number.isInteger(configuredDecimals) &&
  configuredDecimals >= 0 &&
  configuredDecimals <= 3
    ? configuredDecimals
    : (KNOWN_DECIMALS[currencyCode] ?? 3);

const priceFormatter = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: fractionDigits,
  maximumFractionDigits: fractionDigits,
});

export function formatPrice(value: number): string {
  return `${priceFormatter.format(value)} ${currencyLabel}`;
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
