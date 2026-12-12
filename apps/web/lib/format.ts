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

/**
 * The currency label for a locale. The old store prints the code on its English
 * pages ("5.000 OMR") and the Arabic label on its Arabic ones ("5.000 ر.ع.").
 * An explicit NEXT_PUBLIC_CURRENCY_LABEL still wins for both, because that is
 * how the currency is switched from the environment.
 */
export function currencyLabelFor(locale?: string | null): string {
  const override = process.env.NEXT_PUBLIC_CURRENCY_LABEL?.trim();
  const english = Boolean(locale && locale !== "ar");
  // The configured label replaces the Arabic one only: an English page prints
  // the currency code, which is what the old store does ("5.000 OMR") and what
  // an English reader expects, whatever label the Arabic pages were given.
  if (override) return english ? currencyCode : override;
  return english ? currencyCode : currencyLabel;
}

export function formatPrice(value: number, locale?: string | null): string {
  return `${priceFormatter.format(value)} ${currencyLabelFor(locale)}`;
}

export function formatDate(value: Date | string, locale: "ar" | "en" = "ar"): string {
  // The Arabic store keeps its own month names and Latin digits; the English one
  // reads its dates in English rather than with Arabic month names inside an
  // English sentence.
  const tag = locale === "en" ? "en-GB" : "ar-OM-u-nu-latn";
  return new Intl.DateTimeFormat(tag, {
    year: "numeric",
    month: "long",
    day: "numeric",
  }).format(typeof value === "string" ? new Date(value) : value);
}

/** Trim HTML to a plain sentence for cards and meta descriptions. */
/** The old store stores some descriptions HTML-escaped twice, so the tags only
 * appear once the entities are turned back into characters. */
function decodeEntities(value: string): string {
  return value
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&apos;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&");
}

export function plainText(html: string, maxLength = 160): string {
  const text = decodeEntities(decodeEntities(html))
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return text.length > maxLength ? text.slice(0, maxLength - 1).trimEnd() + "…" : text;
}
