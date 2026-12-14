import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { LocaleProvider } from "@/lib/i18n/context";
import { dirFor, locales, normalizeLocale } from "@/lib/i18n/config";
import { translate } from "@/lib/i18n/dictionaries";
import { siteConfig } from "@/lib/site";
import { StructuredData } from "@/components/store/structured-data";
import { canonicalFor, siteUrl } from "@/lib/seo";
import "../globals.css";

type Props = {
  children: ReactNode;
  params: Promise<{ locale: string }>;
};

export async function generateMetadata({ params }: Pick<Props, "params">): Promise<Metadata> {
  const locale = normalizeLocale((await params).locale);
  const title = siteConfig.name;
  const description = translate(locale, siteConfig.description);
  // Each language shares the card written in it; both live on the store's own
  // domain so a link preview never asks for an address that does not serve it.
  const shareImage = `${siteUrl()}${locale === "en" ? "/og-en.png" : "/og-ar.png"}`;

  return {
    title: {
      default: title,
      template: `%s | ${title}`,
    },
    description,
    metadataBase: new URL(siteUrl()),
    applicationName: title,
    icons: {
      icon: [
        { url: "/favicon.ico", sizes: "any" },
        { url: "/icon-32.png", type: "image/png", sizes: "32x32" },
        { url: "/icon-192.png", type: "image/png", sizes: "192x192" },
        { url: "/icon-512.png", type: "image/png", sizes: "512x512" },
      ],
      shortcut: ["/favicon.ico"],
      apple: [{ url: "/apple-icon.png", sizes: "180x180", type: "image/png" }],
    },
    openGraph: {
      type: "website",
      siteName: title,
      title,
      description,
      url: canonicalFor(locale, "/"),
      locale: locale === "en" ? "en_US" : "ar_OM",
      images: [{ url: shareImage, width: 1200, height: 630, alt: title }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [shareImage],
    },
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
      <head>
        {/* The dark-mode pick from the header, applied before the first paint. */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              'try{if(localStorage.getItem("yiti-theme")==="dark"){document.documentElement.classList.add("dark")}}catch(e){}',
          }}
        />
      </head>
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
