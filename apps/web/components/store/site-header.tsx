import Link from "next/link";
import { CartLink } from "./cart-link";
import { SiteMenu } from "./site-menu";
import { siteConfig } from "@/lib/site";

const NAV = [
  { href: "/products", label: "كل المنتجات" },
  { href: "/#categories", label: "الأقسام" },
  { href: "/#new-products", label: "وصل حديثًا" },
];

/**
 * Store header.
 *
 * Narrow screens: one icon on the left (the store menu, which opens every
 * category), the logo centred, the cart on the right, and the search field on
 * its own full-width row underneath. Wide screens keep the old store's single
 * bar: logo, search, links, the categories menu, the account link and the cart.
 */
export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-brand-900/40 bg-brand-900 text-white">
      <div className="mx-auto w-full max-w-6xl px-4 py-2.5">
        {/* Visual sides, not document order: in RTL the first child sits on the
            right. The logo takes the leading edge and the two icons sit together
            on the left; the drawer's opening icon is the outermost one, with the
            cart immediately inside it. */}
        <div className="flex items-center justify-between gap-2 md:hidden">
          <Link href="/" className="flex shrink-0 items-center" aria-label={siteConfig.name}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={siteConfig.logo}
              alt={siteConfig.name}
              className="h-9 w-auto"
              width={1200}
              height={1400}
            />
          </Link>

          <div className="flex items-center gap-2">
            <CartLink />
            <SiteMenu variant="mobile" />
          </div>
        </div>

        <form action="/search" method="get" role="search" className="mt-2 md:hidden">
          <label htmlFor="header-search-mobile" className="sr-only">
            البحث في المتجر
          </label>
          <div className="relative">
            <input
              id="header-search-mobile"
              type="search"
              name="q"
              placeholder="ابحث عن منتج أو كود…"
              className="h-10 w-full rounded-[var(--radius-control)] border border-white/15 bg-white/10 ps-3 pe-10 text-sm text-white transition-colors placeholder:text-white/55 hover:bg-white/15 focus:border-white/40 focus:bg-white/15 focus:outline-none"
            />
            <button
              type="submit"
              aria-label="بحث"
              className="absolute inset-y-0 end-0 flex w-10 items-center justify-center text-white/70 transition-colors hover:text-white"
            >
              <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className="h-4 w-4">
                <circle cx="9" cy="9" r="5.5" stroke="currentColor" strokeWidth="1.6" />
                <path d="M13.2 13.2L17 17" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
              </svg>
            </button>
          </div>
        </form>

        <div className="hidden items-center gap-3 md:flex">
          <Link href="/" className="flex shrink-0 items-center gap-2.5" aria-label={siteConfig.name}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={siteConfig.logo}
              alt={siteConfig.name}
              className="h-10 w-auto sm:h-11"
              width={1200}
              height={1400}
            />
          </Link>

          <form action="/search" method="get" role="search" className="min-w-0 flex-1">
            <label htmlFor="header-search" className="sr-only">
              البحث في المتجر
            </label>
            <div className="relative">
              <input
                id="header-search"
                type="search"
                name="q"
                placeholder="ابحث عن منتج أو كود…"
                className="h-10 w-full rounded-[var(--radius-control)] border border-white/15 bg-white/10 ps-3 pe-10 text-sm text-white transition-colors placeholder:text-white/55 hover:bg-white/15 focus:border-white/40 focus:bg-white/15 focus:outline-none"
              />
              <button
                type="submit"
                aria-label="بحث"
                className="absolute inset-y-0 end-0 flex w-10 items-center justify-center text-white/70 transition-colors hover:text-white"
              >
                <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className="h-4 w-4">
                  <circle cx="9" cy="9" r="5.5" stroke="currentColor" strokeWidth="1.6" />
                  <path d="M13.2 13.2L17 17" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                </svg>
              </button>
            </div>
          </form>

          <nav aria-label="التنقل الرئيسي" className="hidden items-center gap-1 text-sm md:flex">
            {NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="whitespace-nowrap rounded-[var(--radius-control)] px-3 py-2 text-white/80 transition-colors hover:bg-white/10 hover:text-white"
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <SiteMenu variant="desktop" />

          <Link
            href="/account"
            className="hidden items-center gap-2 rounded-[var(--radius-control)] px-3 py-2 text-sm text-white/85 transition-colors hover:bg-white/10 hover:text-white md:flex"
          >
            حسابي
          </Link>
          <CartLink />
        </div>
      </div>
    </header>
  );
}
