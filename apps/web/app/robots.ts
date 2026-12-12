import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/seo";

/**
 * The store is a public shop: the catalogue is meant to be crawled.
 *
 * Only the pages that belong to one signed-in person (the dashboard, the
 * account area, the cart and the checkout) are kept out of the index; the
 * storefront itself is fully open, and the sitemap is advertised here so a
 * crawler finds the catalogue without guessing URLs.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/admin",
          "/seller",
          "/api",
          "/cart",
          "/checkout",
          "/account",
          "/order",
          "/compare",
          "/search",
        ],
      },
    ],
    sitemap: `${siteUrl()}/sitemap.xml`,
    host: siteUrl(),
  };
}
