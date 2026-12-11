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
 * Every response carries this: the store currently runs on a temporary domain
 * and must not be indexed. It is set here rather than in the host's config
 * because the app is the only place that sees every response.
 */
const NOINDEX = { key: "X-Robots-Tag", value: "noindex, nofollow" };

function withNoIndex(response: NextResponse): NextResponse {
  response.headers.set(NOINDEX.key, NOINDEX.value);
  return response;
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  // The dashboard is Arabic-only and has no locale prefix: it must not be
  // rewritten onto /ar.
  if (pathname === "/admin" || pathname.startsWith("/admin/")) {
    return withNoIndex(NextResponse.next());
  }

  if (pathname.startsWith("/api") || pathname.startsWith("/_next") || STATIC_FILE.test(pathname)) {
    return withNoIndex(NextResponse.next());
  }

  const headers = new Headers(request.headers);
  const segments = pathname.split("/").filter(Boolean);
  const first = segments[0];

  if (isLocale(first)) {
    headers.set(LOCALE_HEADER, first);
    return withNoIndex(NextResponse.next({ request: { headers } }));
  }

  headers.set(LOCALE_HEADER, defaultLocale);
  const url = request.nextUrl.clone();
  url.pathname = `/${defaultLocale}${pathname}`;
  return withNoIndex(NextResponse.rewrite(url, { request: { headers } }));
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
