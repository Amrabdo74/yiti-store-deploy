import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { LocaleProvider } from "@/lib/i18n/context";
import { dirFor, locales, normalizeLocale } from "@/lib/i18n/config";
import { translate } from "@/lib/i18n/dictionaries";
import { siteConfig } from "@/lib/site";
import { StructuredData } from "@/components/store/structured-data";
import { siteUrl } from "@/lib/seo";
import "../globals.css";

type Props = {
  children: ReactNode;
  params: Promise<{ locale: string }>;
};

export async function generateMetadata({ params }: Pick<Props, "params">): Promise<Metadata> {
  const locale = normalizeLocale((await params).locale);
  return {
    title: {
      default: siteConfig.name,
      template: `%s | ${siteConfig.name}`,
    },
    description: translate(locale, siteConfig.description),
    metadataBase: new URL(siteUrl()),
  };
}

/** The locales this tree is built for; every other path is rewritten onto one. */
export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export const viewport: Viewport = {
  themeColor: "#ffffff",
};

/**
 * The document, in the language of the URL.
 *
 * Arabic keeps rtl and the same markup it has always had; English is the same
 * tree with ltr and its own copy.
 */
export default async function LocaleLayout({ children, params }: Props) {
  const locale = normalizeLocale((await params).locale);
  return (
    <html lang={locale} dir={dirFor(locale)} className="h-full antialiased">
      <body className="flex min-h-dvh flex-col bg-white text-zinc-900">
        <StructuredData
          data={{
            "@context": "https://schema.org",
            "@type": "Organization",
            name: siteConfig.name,
            alternateName: siteConfig.nameEn,
            url: siteUrl(),
            logo: `${siteUrl()}${siteConfig.logo}`,
            description: translate(locale, siteConfig.description),
            address: {
              "@type": "PostalAddress",
              streetAddress: siteConfig.contact.addressLine,
              addressLocality: siteConfig.contact.city,
              addressCountry: "OM",
            },
            contactPoint: {
              "@type": "ContactPoint",
              telephone: `+${siteConfig.contact.phone}`,
              contactType: "customer service",
              areaServed: "OM",
              availableLanguage: ["ar", "en"],
            },
          }}
        />
        <LocaleProvider locale={locale}>{children}</LocaleProvider>
      </body>
    </html>
  );
}
