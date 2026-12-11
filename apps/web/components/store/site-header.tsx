import Link from "next/link";
import { Suspense } from "react";
import { LocaleLink } from "@/lib/i18n/link";
import { translator } from "@/lib/i18n/dictionaries";
import type { Locale } from "@/lib/i18n/config";
import { AccountMenu } from "./account-menu";
import { CartMenu } from "./cart-menu";
import { LanguageSwitcher } from "./language-switcher";
import { SavedLink } from "./saved-links";
import { SearchBox } from "./search-box";
import { SiteMenu } from "./site-menu";
import { siteConfig } from "@/lib/site";

/**
 * The store's main menu, in the old store's order.
 *
 * «الأقسام» opens the category tree, so it is the one entry that is a menu
 * rather than a link; everything else is a plain destination.
 */
const NAV = [
  { href: "/", label: "الرئيسية" },
  { href: "/stores", label: "عرض المتاجر" },
  { href: "/offers", label: "العروض" },
  { href: "/products", label: "كل المنتجات" },
  { href: "/#new-products", label: "وصل حديثًا" },
];

/**
 * Store header.
 *
 * Wide screens: one bar with the logo, the search field, the account menu, the
 * cart menu and, pushed to the far end, the seller sign-in block; under it the
 * main menu with the categories tree.
 *
 * Narrow screens: a strip with the sign-in links, the seller block and the
 * language switch, then the sticky bar of icons the old store used: menu and
 * wishlist on the leading side, the logo in the middle, compare and cart on the
 * other side, with the search field under them.
 */
export function SiteHeader({ locale }: { locale: Locale }) {
  const t = translator(locale);
  return (
    <header className="text-white">
      <div className="bg-brand-900 md:hidden">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-2 px-4 py-1.5 text-[11px]">
          <div className="flex items-center gap-2.5">
            <LocaleLink href="/account/login" className="text-white/85 hover:text-white">
              {t("دخول")}
            </LocaleLink>
            <span className="text-white/25">|</span>
            <LocaleLink href="/account/register" className="text-white/85 hover:text-white">
              {t("تسجيل")}
            </LocaleLink>
            <span className="text-white/25">|</span>
            {/* The seller panel sits outside the language routes, so it takes a plain link. */}
            <Link href="/seller/login" className="flex items-center gap-1 text-white/85 hover:text-white">
              <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className="h-3.5 w-3.5">
                <circle cx="10" cy="7" r="3.2" stroke="currentColor" strokeWidth="1.6" />
                <path d="M4 16.5c.7-2.9 3.1-4.4 6-4.4s5.3 1.5 6 4.4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
              </svg>
              {t("دخول البائع")}
            </Link>
          </div>
          <Suspense fallback={null}>
            <LanguageSwitcher tone="dark" />
          </Suspense>
        </div>
      </div>

      <div className="sticky top-0 z-40 border-b border-brand-900/40 bg-brand-900">
        <div className="mx-auto w-full max-w-6xl px-4">
          {/* Narrow: menu, wishlist, logo, compare, cart. */}
          <div className="flex items-center justify-between gap-1 py-2.5 md:hidden">
            <div className="flex items-center gap-0.5">
              <SiteMenu variant="mobile" />
              <SavedLink kind="wishlist" />
            </div>

            <LocaleLink href="/" className="flex shrink-0 items-center" aria-label={siteConfig.name}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={siteConfig.logo} alt={siteConfig.name} className="h-9 w-auto" width={1200} height={1400} />
            </LocaleLink>

            <div className="flex items-center gap-0.5">
              <SavedLink kind="compare" />
              <CartMenu />
            </div>
          </div>

          <div className="mt-2 md:hidden">
            <SearchBox variant="header" />
          </div>

          {/* Wide: one bar. */}
          <div className="hidden items-center gap-3 py-2.5 md:flex">
            <LocaleLink href="/" className="flex shrink-0 items-center gap-2.5" aria-label={siteConfig.name}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={siteConfig.logo}
                alt={siteConfig.name}
                className="h-10 w-auto sm:h-11"
                width={1200}
                height={1400}
              />
            </LocaleLink>

            <SearchBox variant="header" className="min-w-0 flex-1 md:min-w-[140px]" />

            <AccountMenu />
            <CartMenu />

            {/* The seller block closes the bar on its own, the way the old store
                kept it apart from the customer account menu. */}
            <Link
              href="/seller/login"
              className="ms-1 flex items-center gap-2 whitespace-nowrap rounded-[var(--radius-control)] border border-white/25 px-3 py-2 text-xs text-white/85 transition-colors hover:bg-white/10 hover:text-white"
            >
              <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className="h-4 w-4">
                <circle cx="10" cy="7" r="3.2" stroke="currentColor" strokeWidth="1.6" />
                <path d="M4 16.5c.7-2.9 3.1-4.4 6-4.4s5.3 1.5 6 4.4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
              </svg>
              {t("دخول البائع")}
            </Link>
          </div>

          {/* Wide: the main menu, with the category tree as its second entry. */}
          <nav
            aria-label={t("التنقل الرئيسي")}
            className="hidden items-center gap-1 border-t border-white/10 py-1 text-sm md:flex"
          >
            {NAV.map((item, index) => (
              <span key={item.href} className="flex items-center gap-1">
                {index === 1 ? <SiteMenu variant="desktop" /> : null}
                <LocaleLink
                  href={item.href}
                  className="whitespace-nowrap rounded-[var(--radius-control)] px-3 py-2 text-white/80 transition-colors hover:bg-white/10 hover:text-white"
                >
                  {t(item.label)}
                </LocaleLink>
              </span>
            ))}
            <LocaleLink
              href="/seller/register"
              className="whitespace-nowrap rounded-[var(--radius-control)] px-3 py-2 text-white/80 transition-colors hover:bg-white/10 hover:text-white"
            >
              {t("بيع في يتي")}
            </LocaleLink>
          </nav>
        </div>
      </div>
    </header>
  );
}
