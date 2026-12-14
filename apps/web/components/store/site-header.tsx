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
import { ThemeToggle } from "./theme-toggle";
import { CurrencySwitcher } from "./currency-switcher";
import { siteConfig } from "@/lib/site";

/**
 * The store's main menu, in the old store's order.
 *
 * «الأقسام» opens the category tree, so it is the one entry that is a menu
 * rather than a link; everything else is a plain destination.
 */
const NAV = [
  { href: "/", label: "الصفحة الرئيسية" },
  { href: "/stores", label: "عرض المتاجر" },
  { href: "/blog", label: "المدونة" },
  { href: "/offers", label: "وفر 30%" },
];

/**
 * Store header.
 *
 * Wide screens: one bar with the logo, the search field, the account menu, the
 * cart menu; under it the main menu with the categories tree.
 *
 * Narrow screens: a strip with the same account entry and the language switch,
 * then the sticky bar of icons the old store used: menu and wishlist on the
 * leading side, the logo in the middle, compare and cart on the other side, with
 * the search field under them.
 *
 * One account entry in both layouts: the customer account, the compare list, the
 * wishlist and the seller sign-in all live inside it.
 */
export function SiteHeader({ locale }: { locale: Locale }) {
  const t = translator(locale);
  return (
    <header className="text-white">
      <div className="bg-brand-900 md:hidden">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-3 py-1">
          <AccountMenu compact />
          <div className="flex items-center gap-1">
            <CurrencySwitcher />
            <ThemeToggle />
            <Suspense fallback={null}>
              <LanguageSwitcher tone="dark" className="shrink-0" />
            </Suspense>
          </div>
        </div>
      </div>

      <div className="sticky top-0 z-40 border-b border-brand-900/40 bg-brand-900">
        <div className="mx-auto w-full max-w-6xl px-4">
          {/* Narrow: menu, wishlist, logo, compare, cart. */}
          <div className="flex items-center justify-between gap-1 py-1 md:hidden">
            <div className="flex items-center gap-0.5">
              <SiteMenu variant="mobile-labeled" />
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

          <div className="pb-2.5 md:hidden">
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

            <div className="min-w-0 flex-1">
              <SearchBox variant="header" />
            </div>

            <Suspense fallback={null}>
              <LanguageSwitcher tone="dark" variant="menu" />
            </Suspense>
            {/* The old header prints the words beside these two icons, and keeps
                the dark-mode switch next to them. */}
            <CurrencySwitcher />
            <SavedLink kind="compare" withLabel />
            <SavedLink kind="wishlist" withLabel />
            <ThemeToggle withLabel />
            <AccountMenu />
            <CartMenu />

          </div>

          {/* Wide: the old store's five menu entries, with no category dropdown. */}
          <nav
            aria-label={t("التنقل الرئيسي")}
            className="hidden items-center gap-1 border-t border-white/10 py-1 text-sm md:flex"
          >
            {NAV.map((item) => (
              <span key={item.href} className="flex items-center gap-1">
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
