import type { MetadataRoute } from "next";

/**
 * The store runs on a temporary host name and must not be crawled.
 *
 * The same rule is repeated as an X-Robots-Tag header in the middleware, so a
 * host that keeps serving its own /robots.txt cannot undo it.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", disallow: "/" }],
  };
}
