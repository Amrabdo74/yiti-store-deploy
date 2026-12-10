/**
 * Static site configuration.
 *
 * Identity (name, logo, contact details, footer links) comes from the old
 * store and must stay the same; only the design changes.
 */
export const siteConfig = {
  name: "يتي | Yiti",
  nameAr: "يتي",
  nameEn: "Yiti Store",
  // The old store's own tagline, from its page title.
  description: "تسوق إلكتروني في سلطنة عمان | عروض وتخفيضات",
  logo: "/yiti-logo.png",
  defaultLocale: "ar" as const,
  locales: ["ar", "en"] as const,
  currency: "OMR",
  currencyLabel: "ر.ع.",
  locale: "ar-OM",
  contact: {
    country: "سلطنة عمان",
    city: "مسقط",
    addressLine: "Mabela Industrial, Street No. 3",
    phone: "96878048002",
    phoneDisplay: "96878048002",
    fax: "112",
    hours: [
      { day: "الأحد – الخميس", time: "9:00 ص – 5:00 م" },
      { day: "الجمعة – السبت", time: "مغلق" },
    ],
  },
} as const;

/** Footer links, same pages as the old store, in the same order. */
export const footerLinks = [
  { label: "About Us", href: "/about" },
  { label: "Delivery Information", href: "/delivery" },
  { label: "Exchange & Return", href: "/returns" },
  { label: "Privacy Policy", href: "/privacy" },
  { label: "Terms & Conditions", href: "/terms" },
  { label: "Contact Us", href: "/contact" },
  { label: "Site Map", href: "/sitemap" },
  { label: "Brands", href: "/brands" },
] as const;

export type Locale = (typeof siteConfig.locales)[number];
