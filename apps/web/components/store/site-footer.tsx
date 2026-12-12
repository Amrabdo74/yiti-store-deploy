import { Suspense } from "react";
import { LanguageSwitcher } from "./language-switcher";
import { LocaleLink } from "@/lib/i18n/link";
import { NewsletterForm } from "./newsletter-form";
import { translator } from "@/lib/i18n/dictionaries";
import type { Locale } from "@/lib/i18n/config";
import { footerLinks, siteConfig } from "@/lib/site";
import { SOCIAL_LINKS, SocialIcon } from "@/lib/social";

/**
 * Footer: the same pages and the same contact details as the old store.
 */
export function SiteFooter({ locale }: { locale: Locale }) {
  const t = translator(locale);
  return (
    <footer className="mt-16 bg-brand-900 text-white">
      <div className="mx-auto grid w-full max-w-6xl grid-cols-2 gap-x-6 gap-y-8 px-4 py-12 sm:grid-cols-4 lg:grid-cols-5 lg:gap-10">
        {/* Below lg the brand takes its own row, so the four link blocks sit in a
            deliberate 2x2 (mobile) or single row (tablet) instead of scattering. */}
        <div className="col-span-2 min-w-0 space-y-4 sm:col-span-4 lg:col-span-1">
          <LocaleLink href="/" aria-label={siteConfig.name}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={siteConfig.logo}
              alt={siteConfig.name}
              className="h-12 w-auto"
              width={1200}
              height={1400}
            />
          </LocaleLink>
          <p className="max-w-xs text-xs leading-6 break-words text-white/60">{t(siteConfig.description)}</p>
          {/* The eight accounts the old store links to, each with its own mark. */}
          <ul className="flex flex-wrap items-center gap-2">
            {SOCIAL_LINKS.map((link) => (
              <li key={link.key}>
                <a
                  href={link.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={link.label}
                  title={link.label}
                  className="flex size-8 items-center justify-center rounded-full bg-white/10 text-white/80 transition-colors hover:bg-white/20 hover:text-white"
                >
                  <SocialIcon name={link.key} className="size-4" />
                </a>
              </li>
            ))}
          </ul>
        </div>

        <div className="space-y-3">
          {/* The old store's own newsletter block, writing to its own list. */}
          <p className="text-sm font-semibold text-white">{t("النشرة البريدية")}</p>
          <p className="max-w-xs text-xs leading-6 text-white/60">
            {t("تابع آخر الأخبار والعروض الترويجية عن طريق الاشتراك في نشرتنا الإخبارية")}
          </p>
          <NewsletterForm
            labels={{
              placeholder: t("بريدك الإلكتروني"),
              button: t("اشترك"),
              done: t("تم الاشتراك. شكراً!"),
              already: t("البريد ده مشترك عندنا بالفعل."),
            }}
          />
        </div>

        <div className="space-y-3">
          <p className="text-sm font-semibold text-white">{t("روابط")}</p>
          <ul className="space-y-2 text-xs">
            {footerLinks.slice(0, 4).map((link) => (
              <li key={link.href}>
                <LocaleLink href={link.href} className="text-white/70 transition-colors hover:text-white">
                  {t(link.label)}
                </LocaleLink>
              </li>
            ))}
          </ul>
        </div>

        <div className="space-y-3">
          <p className="text-sm font-semibold text-white">{t("المتجر")}</p>
          <ul className="space-y-2 text-xs">
            {footerLinks.slice(4).map((link) => (
              <li key={link.href}>
                <LocaleLink href={link.href} className="text-white/70 transition-colors hover:text-white">
                  {t(link.label)}
                </LocaleLink>
              </li>
            ))}
            <li>
              <LocaleLink href="/products" className="text-white/70 transition-colors hover:text-white">
                {t("جميع المنتجات")}
              </LocaleLink>
            </li>
          </ul>
        </div>

        <div className="space-y-3">
          <p className="text-sm font-semibold text-white">{t("تواصل معنا")}</p>
          <ul className="space-y-2 text-xs leading-6 text-white/70">
            <li>{siteConfig.contact.addressLine}</li>
            <li>
              {t(siteConfig.contact.country)} - {t(siteConfig.contact.city)}
            </li>
            <li>
              {t("تليفون")}:{" "}
              <a
                href={`tel:+${siteConfig.contact.phone}`}
                dir="ltr"
                className="inline-block text-white transition-colors hover:text-white/80"
              >
                {siteConfig.contact.phoneDisplay}
              </a>
            </li>
            <li>{t("فاكس")}: {siteConfig.contact.fax}</li>
          </ul>
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="mx-auto flex w-full max-w-6xl flex-col items-start gap-3 px-4 py-4 text-[11px] text-white/50 sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {siteConfig.name} — {t("جميع الحقوق محفوظة. الأسعار بالريال العماني")} ({siteConfig.currency}).
          </p>
          <p>{t("الأسعار معروضة بثلاث خانات عشرية.")}</p>
          <Suspense fallback={null}>
            <LanguageSwitcher tone="dark" className="self-start sm:order-first sm:self-auto" />
          </Suspense>
        </div>
      </div>
    </footer>
  );
}
