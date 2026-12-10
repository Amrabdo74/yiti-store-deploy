/**
 * Static site configuration.
 * Values that change per environment (URLs, keys) belong in env vars instead.
 */
export const siteConfig = {
  name: "يتي ستور",
  nameEn: "Yiti Store",
  description: "متجر إلكتروني جديد — نسخة Next.js من متجر يتي.",
  defaultLocale: "ar" as const,
  locales: ["ar", "en"] as const,
  currency: "OMR",
  currencyLabel: "ر.ع.",
  locale: "ar-OM",
} as const;

export type Locale = (typeof siteConfig.locales)[number];
