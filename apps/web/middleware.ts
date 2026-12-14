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
 * It is answered here rather than by the `[slug]` page because a streamed page
 * has already sent its 200 by the time it decides the page does not exist: the
 * status has to be part of the response itself, and it has to be a real 404.
 * The page is the store's own: its logo, its two ways back into the catalogue
 * and the contact page, in the language of the address that was opened.
 */
function notFoundPage(locale: "ar" | "en"): NextResponse {
  const copy =
    locale === "en"
      ? { title: "Page not found", body: "The link you opened does not exist, or the product or category was removed from the store.", home: "Home", products: "All products", contact: "Contact us" }
      : { title: "الصفحة مش موجودة", body: "الرابط اللي فتحته مش موجود، أو المنتج/القسم اتشال من المتجر.", home: "الرئيسية", products: "كل المنتجات", contact: "تواصل معنا" };
  const dir = locale === "en" ? "ltr" : "rtl";
  const prefix = locale === "en" ? "/en" : "";
  const html = `<!doctype html><html lang="${locale}" dir="${dir}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${copy.title} | يتي | Yiti</title><meta name="robots" content="noindex"></head><body style="margin:0;font-family:system-ui,-apple-system,'Segoe UI',sans-serif;background:#faf9f5;color:#1f2a24"><main style="min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:32px;text-align:center"><span style="display:inline-flex;align-items:center;justify-content:center;background:#1f5c46;border-radius:14px;padding:14px 20px"><img src="/yiti-logo.png" alt="يتي | Yiti" style="height:52px;width:auto"></span><p style="margin:0;font-size:12px;letter-spacing:.3em;color:#1f5c46;font-weight:600">404</p><h1 style="margin:0;font-size:26px;font-weight:600">${copy.title}</h1><p style="margin:0;max-width:32rem;font-size:14px;line-height:1.9;color:#5b6b62">${copy.body}</p><nav style="display:flex;flex-wrap:wrap;gap:10px;justify-content:center;margin-top:6px"><a href="${prefix}/" style="background:#1f5c46;color:#fff;text-decoration:none;padding:10px 18px;border-radius:8px;font-size:14px">${copy.home}</a><a href="${prefix}/products" style="border:1px solid #d8d5c9;color:#1f2a24;text-decoration:none;padding:10px 18px;border-radius:8px;font-size:14px">${copy.products}</a><a href="${prefix}/contact" style="border:1px solid #d8d5c9;color:#1f2a24;text-decoration:none;padding:10px 18px;border-radius:8px;font-size:14px">${copy.contact}</a></nav></main></body></html>`;
  return new NextResponse(html, {
    status: 404,
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" },
  });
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
  if (rest.length === 1 && !KNOWN_TOP_LEVEL.has(rest[0])) {
    return notFoundPage(localePrefix === "en" ? "en" : "ar");
  }

  // A category id that is not in the store is a real 404, not an empty page.
  if (rest.length === 2 && rest[0] === "category" && (await categoryMissing(rest[1]))) {
    return notFoundPage(localePrefix === "en" ? "en" : "ar");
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
