import { NextResponse, type NextRequest } from "next/server";
import { LOCALE_HEADER, defaultLocale, isLocale } from "@/lib/i18n/config";

/**
 * Language routing.
 *
 * Arabic keeps the URLs it has always had: an unprefixed path is rewritten onto
 * /ar internally, so the address bar does not change and the Arabic pages render
 * exactly as before. /ar and /en are real paths on the same route tree.
 */
const STATIC_FILE = /\.(?:png|jpe?g|gif|svg|webp|avif|ico|css|js|map|txt|xml|json|webmanifest|woff2?|ttf|otf)$/i;

/**
 * The dashboard is the one part of the app that must never be indexed: it is
 * private to the store owner. The storefront itself is a public shop and is
 * left crawlable, with its own robots.txt and sitemap.
 */
const NOINDEX = { key: "X-Robots-Tag", value: "noindex, nofollow" };

function withNoIndex(response: NextResponse): NextResponse {
  response.headers.set(NOINDEX.key, NOINDEX.value);
  return response;
}

/**
 * The single-segment paths the store actually serves.
 *
 * The information pages live under `/[slug]`, which otherwise accepts any word
 * and renders an empty shell. A page that does not exist has to answer with a
 * real 404, so an unknown single segment is sent to a path no route matches
 * instead of being rendered as an empty page.
 */
const KNOWN_TOP_LEVEL = new Set([
  "about", "delivery", "privacy", "terms", "returns", "faq",
  "products", "search", "brands", "sitemap", "contact", "cart", "checkout",
  "account", "product", "category", "order", "admin", "login", "register",
]);

const MISSING = "/__not-found__/page";

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  // The dashboard is Arabic-only and has no locale prefix: it must not be
  // rewritten onto /ar.
  if (pathname === "/admin" || pathname.startsWith("/admin/")) {
    return withNoIndex(NextResponse.next());
  }

  if (pathname.startsWith("/api") || pathname.startsWith("/_next") || STATIC_FILE.test(pathname)) {
    return NextResponse.next();
  }

  const headers = new Headers(request.headers);
  const segments = pathname.split("/").filter(Boolean);
  const first = segments[0];

  const localePrefix = isLocale(first) ? first : "";
  const rest = localePrefix === "" ? segments : segments.slice(1);
  if (rest.length === 1 && !KNOWN_TOP_LEVEL.has(rest[0])) {
    const missing = request.nextUrl.clone();
    missing.pathname = `${localePrefix === "" ? "" : `/${localePrefix}`}${MISSING}`;
    return NextResponse.rewrite(missing);
  }

  if (isLocale(first)) {
    headers.set(LOCALE_HEADER, first);
    return NextResponse.next({ request: { headers } });
  }

  headers.set(LOCALE_HEADER, defaultLocale);
  const url = request.nextUrl.clone();
  url.pathname = `/${defaultLocale}${pathname}`;
  return NextResponse.rewrite(url, { request: { headers } });
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
