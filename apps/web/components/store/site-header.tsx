import Link from "next/link";
import { LocaleLink } from "@/lib/i18n/link";
import { translator } from "@/lib/i18n/dictionaries";
import type { Locale } from "@/lib/i18n/config";
import { CartLink } from "./cart-link";
import { SavedLinks } from "./saved-links";
import { SearchBox } from "./search-box";
import { SiteMenu } from "./site-menu";
import { siteConfig } from "@/lib/site";

const NAV = [
  { href: "/stores", label: "المتاجر" },
  { href: "/offers", label: "العروض" },
  { href: "/products", label: "كل المنتجات" },
  { href: "/#categories", label: "الأقسام" },
  { href: "/#new-products", label: "وصل حديثًا" },
];

/**
 * Store header.
 *
 * Narrow screens: the store menu at the far left, the cart beside it, the logo
 * on the right, and the search field on its own full-width row underneath. Wide
 * screens keep the old store's single bar: logo, search, links, the categories
 * menu, the account link and the cart.
 */
export function SiteHeader({ locale }: { locale: Locale }) {
  const t = translator(locale);
  return (
    <header className="sticky top-0 z-40 border-b border-brand-900/40 bg-brand-900 text-white">
      <div className="mx-auto w-full max-w-6xl px-4 py-2.5">
        {/* Visual sides, not document order: in RTL the first child sits on the
            right. The logo takes the leading edge and the two icons sit together
            on the left; the drawer's opening icon is the outermost one, with the
            cart immediately inside it. */}
        <div className="flex items-center justify-between gap-2 md:hidden">
          <LocaleLink href="/" className="flex shrink-0 items-center" aria-label={siteConfig.name}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={siteConfig.logo}
              alt={siteConfig.name}
              className="h-9 w-auto"
              width={1200}
              height={1400}
            />
          </LocaleLink>

          <div className="flex items-center gap-1">
            <SavedLinks variant="mobile" />
            <CartLink />
            <SiteMenu variant="mobile" />
          </div>
        </div>

        <div className="mt-2 md:hidden">
          <SearchBox variant="header" />
        </div>

        <div className="hidden items-center gap-3 md:flex">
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

          <nav aria-label={t("التنقل الرئيسي")} className="hidden items-center gap-1 text-sm lg:flex">
            {NAV.map((item) => (
              <LocaleLink
                key={item.href}
                href={item.href}
                className="whitespace-nowrap rounded-[var(--radius-control)] px-3 py-2 text-white/80 transition-colors hover:bg-white/10 hover:text-white"
              >
                {t(item.label)}
              </LocaleLink>
            ))}
          </nav>

          {/* The categories menu is the bar's own entry below lg; on wide screens
              the links above already carry «الأقسام», so the icon would repeat it. */}
          <div className="lg:hidden">
            <SiteMenu variant="desktop" />
          </div>

          <LocaleLink
            href="/account"
            className="hidden items-center gap-2 rounded-[var(--radius-control)] px-3 py-2 text-sm text-white/85 transition-colors hover:bg-white/10 hover:text-white lg:flex"
          >
            {t("حسابي")}
          </LocaleLink>
          <LocaleLink
            href="/account/login"
            className="hidden whitespace-nowrap px-2 py-2 text-sm text-white/80 transition-colors hover:text-white lg:block"
          >
            {t("تسجيل الدخول")}
          </LocaleLink>
          {/* The seller panel sits outside the language routes, so it takes a plain link. */}
          <Link
            href="/seller/login"
            className="hidden whitespace-nowrap px-2 py-2 text-xs text-white/60 transition-colors hover:text-white lg:block"
          >
            {t("دخول البائع")}
          </Link>
          <LocaleLink
            href="/account/register"
            className="hidden whitespace-nowrap rounded-[var(--radius-control)] border border-white/30 px-3 py-1.5 text-sm text-white/90 transition-colors hover:bg-white/10 lg:block"
          >
            {t("إنشاء حساب")}
          </LocaleLink>
          <SavedLinks variant="desktop" />
          <CartLink />
        </div>
      </div>
    </header>
  );
}
