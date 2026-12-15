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
  "wishlist", "compare", "stores", "store", "offers", "blog",
]);

/**
 * The page a wrong link gets.
 *
 * The store's 404 is the old store's own page, rendered by the app. The status cannot be settled
 * after the fact for a page that streams, so the middleware asks for the page itself and hands the
 * same HTML back with the status of a missing page — the visitor sees the store's 404, and the
 * answer is a real 404.
 */
async function missingPage(request: NextRequest, locale: "ar" | "en"): Promise<NextResponse> {
  const headers = { accept: "text/html", [LOCALE_HEADER]: locale };
  try {
    const page = await fetch(new URL(`/${locale}/_page404`, request.url), { headers, cache: "no-store" });
    if (page.ok) {
      return new NextResponse(await page.text(), {
        status: 404,
        headers: {
          "content-type": "text/html; charset=utf-8",
          "cache-control": "no-store",
          [NOINDEX.key]: NOINDEX.value,
        },
      });
    }
  } catch {
    // The page itself could not be reached: fall through to the plain answer below.
  }
  const fallback = locale === "en" ? "Page not found" : "الصفحة مش موجودة";
  return new NextResponse(
    `<!doctype html><html lang="${locale}" dir="${locale === "en" ? "ltr" : "rtl"}"><head><meta charset="utf-8"><title>${fallback} | يتي | Yiti</title></head><body style="font-family:system-ui,sans-serif;padding:40px;text-align:center"><h1>${fallback}</h1><p><a href="/${locale === "en" ? "en" : ""}/">${locale === "en" ? "Home" : "الرئيسية"}</a></p></body></html>`,
    { status: 404, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", [NOINDEX.key]: NOINDEX.value } },
  );
}

/**
 * Where the store's own service lives.
 *
 * Resolved the same way the API client resolves it: a host can hand its
 * variables to the build step and not to the running process, so the build-time
 * value is the last resort.
 */
function apiBase(): string {
  return (process.env.API_INTERNAL_URL || process.env.API_URL || process.env.YITI_BUILD_API_URL || "")
    .trim()
    .replace(/\/$/, "");
}

/**
 * True only when the service itself says the category does not exist.
 *
 * A streamed page has already sent its 200 by the time it decides the category
 * is missing, so the status has to be settled here, before the page renders.
 * Every other answer - a timeout, a 500, no address at all - leaves the page
 * alone: a broken service must never turn a real category into a 404.
 */
async function categoryMissing(id: string): Promise<boolean> {
  const base = apiBase();
  if (!base || !/^\d+$/.test(id)) return false;
  try {
    const response = await fetch(`${base}/api/categories/${id}`, {
      headers: { accept: "application/json" },
      cache: "no-store",
    });
    return response.status === 404;
  } catch {
    return false;
  }
}

/**
 * True only when the service itself says the product does not exist.
 *
 * A product that is not in the store answered 404 on the old store, and its 404 page came with
 * that status. The product page streams, so the answer has to be settled before it renders.
 */
async function productMissing(id: string): Promise<boolean> {
  const base = apiBase();
  if (!base || !/^\d+$/.test(id)) return false;
  try {
    const response = await fetch(`${base}/api/products/${id}`, {
      headers: { accept: "application/json" },
      cache: "no-store",
    });
    return response.status === 404;
  } catch {
    return false;
  }
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  // The dashboard is Arabic-only and has no locale prefix: it must not be
  // rewritten onto /ar.
  if (pathname === "/admin" || pathname.startsWith("/admin/")) {
    return withNoIndex(NextResponse.next());
  }

  // The print-only renders (a commission invoice sheet, and whatever follows it)
  // are their own root pages with no locale: rewriting them onto /ar would 404.
  if (pathname === "/print" || pathname.startsWith("/print/")) {
    return withNoIndex(NextResponse.next());
  }

  // The seller dashboard has no locale prefix of its own: /seller and
  // /seller/login are their own pages, so they are never rewritten onto /ar.
  if (pathname === "/seller" || pathname.startsWith("/seller/")) {
    return withNoIndex(NextResponse.next());
  }

  // The same seller pages are reachable under a language prefix, so a link
  // built for the English storefront (/en/seller/register) opens the English
  // page instead of a 404. The prefix is dropped for the page itself.
  const sellerInLocale = /^\/(ar|en)\/seller(\/.*)?$/.exec(pathname);
  if (sellerInLocale) {
    const headers = new Headers(request.headers);
    headers.set(LOCALE_HEADER, sellerInLocale[1]);
    const url = request.nextUrl.clone();
    url.pathname = `/seller${sellerInLocale[2] ?? ""}`;
    return withNoIndex(NextResponse.rewrite(url, { request: { headers } }));
  }

  if (pathname.startsWith("/api") || pathname.startsWith("/_next") || STATIC_FILE.test(pathname)) {
    return NextResponse.next();
  }

  const headers = new Headers(request.headers);
  const segments = pathname.split("/").filter(Boolean);
  const first = segments[0];

  const localePrefix = isLocale(first) ? first : "";
  const rest = localePrefix === "" ? segments : segments.slice(1);
  // The page the middleware asks for to build the store's 404: it renders normally.
  if (rest[0] === "_page404") {
    return withNoIndex(NextResponse.next({ request: { headers } }));
  }

  if (rest.length === 1 && !KNOWN_TOP_LEVEL.has(rest[0])) {
    return await missingPage(request, localePrefix === "en" ? "en" : "ar");
  }

  // A category id that is not in the store is a real 404, not an empty page.
  if (rest.length === 2 && rest[0] === "category" && (await categoryMissing(rest[1]))) {
    return await missingPage(request, localePrefix === "en" ? "en" : "ar");
  }

  // A product id the store does not have is a real 404 too, as it was on the old store.
  if (rest.length === 2 && rest[0] === "product" && (await productMissing(rest[1]))) {
    return await missingPage(request, localePrefix === "en" ? "en" : "ar");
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
