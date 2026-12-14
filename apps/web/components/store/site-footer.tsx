import { Suspense } from "react";
import { LanguageSwitcher } from "./language-switcher";
import { LocaleLink } from "@/lib/i18n/link";

/**
 * The shop's own accounts, exactly the addresses the old store's footer links
 * to. The LinkedIn entry points at the profile-settings URL the old footer
 * carries; it is copied as it is rather than corrected.
 */
const SOCIALS: { key: string; label: string; href: string; path: string }[] = [
  { key: "facebook", label: "فيسبوك", href: "https://www.facebook.com/profile.php?id=100087228537622&mibextid=ZbWKwL", path: "M13 9h3V6h-3c-2.2 0-4 1.8-4 4v2H7v3h2v6h3v-6h3l1-3h-4v-2c0-.6.4-1 1-1Z" },
  { key: "x", label: "إكس", href: "https://x.com/yitiom", path: "M4 4h4l4.5 6L17 4h3l-6.4 8.2L20.5 20h-4l-4.7-6.3L6.6 20H3.5l6.7-8.6L4 4Z" },
  { key: "instagram", label: "إنستغرام", href: "https://www.instagram.com/yiti.om/?igshid=YmMyMTA2M2Y%3D", path: "M12 7.5A4.5 4.5 0 1 0 12 16.5 4.5 4.5 0 0 0 12 7.5Zm0 7.4a2.9 2.9 0 1 1 0-5.8 2.9 2.9 0 0 1 0 5.8ZM17.3 7a1 1 0 1 1-2 0 1 1 0 0 1 2 0ZM16.5 3.5h-9A4 4 0 0 0 3.5 7.5v9a4 4 0 0 0 4 4h9a4 4 0 0 0 4-4v-9a4 4 0 0 0-4-4Zm2.4 13a2.4 2.4 0 0 1-2.4 2.4h-9a2.4 2.4 0 0 1-2.4-2.4v-9A2.4 2.4 0 0 1 7.5 5h9a2.4 2.4 0 0 1 2.4 2.4v9Z" },
  { key: "tiktok", label: "تيك توك", href: "https://www.tiktok.com/@yiti.om?_t=ZS-8s2R3PENsON&_r=1", path: "M16 3h-2.6v11.2a2.2 2.2 0 1 1-1.9-2.2V9.3a4.9 4.9 0 1 0 4.5 4.9V8.6a5.4 5.4 0 0 0 3 1v-2.6A3.1 3.1 0 0 1 16 3Z" },
  { key: "youtube", label: "يوتيوب", href: "https://youtube.com/@yitiapp4049", path: "M21 8.4a3 3 0 0 0-2.1-2.1C17 5.8 12 5.8 12 5.8s-5 0-6.9.5A3 3 0 0 0 3 8.4 31 31 0 0 0 2.6 12c0 1.2.1 2.4.4 3.6a3 3 0 0 0 2.1 2.1c1.9.5 6.9.5 6.9.5s5 0 6.9-.5a3 3 0 0 0 2.1-2.1c.3-1.2.4-2.4.4-3.6s-.1-2.4-.4-3.6ZM10.2 15V9l5.2 3-5.2 3Z" },
  { key: "snapchat", label: "سناب شات", href: "https://www.snapchat.com/add/yiti.om", path: "M12 3c2.5 0 4 1.8 4 4.2 0 .9-.1 1.7-.1 2.2.5.2 1-.4 1.5-.2.5.2.5.9-.1 1.4-.5.5-1.3.8-1.3 1.3 0 .6 1.3 2.4 3 2.9.4.1.5.6.2.9-.6.6-1.6.7-2 1-.2.2-.2.6-.5.7-.5.2-1.2-.2-2 .1-.9.3-1.4 1.4-2.7 1.4s-1.8-1.1-2.7-1.4c-.8-.3-1.5.1-2-.1-.3-.1-.3-.5-.5-.7-.4-.3-1.4-.4-2-1-.3-.3-.2-.8.2-.9 1.7-.5 3-2.3 3-2.9 0-.5-.8-.8-1.3-1.3-.6-.5-.6-1.2-.1-1.4.5-.2 1 .4 1.5.2 0-.5-.1-1.3-.1-2.2C8 4.8 9.5 3 12 3Z" },
  { key: "linkedin", label: "لينكدإن", href: "https://www.linkedin.com/public-profile/settings?trk=d_flagship3_profile_self_view_public_profile", path: "M6.5 8.5h-3V20h3V8.5ZM5 7.2A1.7 1.7 0 1 0 5 3.8a1.7 1.7 0 0 0 0 3.4ZM20.5 13.6c0-3.2-1.7-4.7-4-4.7-1.8 0-2.6 1-3.1 1.7V8.5h-3V20h3v-6.4c0-1.5.6-2.4 1.9-2.4 1.2 0 1.7.8 1.7 2.4V20h3v-6.4Z" },
  { key: "whatsapp", label: "واتساب", href: "https://wa.me/+96877174705", path: "M12 3a9 9 0 0 0-7.7 13.6L3 21l4.5-1.2A9 9 0 1 0 12 3Zm4.8 12.3c-.2.6-1.2 1.1-1.7 1.2-.5.1-1 .1-1.6-.1a11 11 0 0 1-4.3-3.2c-.8-1.1-1.1-2-1.1-2.6 0-.6.3-1.1.6-1.4.2-.2.4-.3.6-.3h.5c.2 0 .3.1.5.4l.6 1.4c.1.2 0 .4-.1.5l-.4.5c-.1.2-.2.3 0 .6.3.5.7 1 1.2 1.4.4.3.8.5 1 .6.2.1.4.1.6-.1l.6-.7c.2-.2.3-.2.5-.1l1.4.7c.2.1.3.2.4.3 0 .1 0 .5-.2 1Z" },
];

import { NewsletterForm } from "./newsletter-form";
import { translator } from "@/lib/i18n/dictionaries";
import type { Locale } from "@/lib/i18n/config";
import { siteConfig } from "@/lib/site";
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
          {/* The old newsletter block carries this line, with the store's own spelling. */}
          <label className="flex items-center gap-2 text-[11px] text-white/60">
            <input type="checkbox" defaultChecked className="size-3 accent-white" />
            <span>
              {t("لقد قرأت ووافقت على")}{" "}
              <LocaleLink href="/privacy" className="underline">
                سياسية الخصوصية
              </LocaleLink>
            </span>
          </label>
          <NewsletterForm
            labels={{
              placeholder: t("بريدك الإلكتروني"),
              button: t("اشترك"),
              done: t("تم الاشتراك. شكراً!"),
              already: t("البريد ده مشترك عندنا بالفعل."),
            }}
          />
        </div>

        {/* The old footer's two link columns, in its own words and its own order:
            معلومات then خدمة العملاء, each pointing at the page that carries the
            same content here. */}
        <div className="space-y-3">
          <p className="text-sm font-semibold text-white">{t("معلومات")}</p>
          <ul className="space-y-2 text-xs">
            {[
              { label: "من نحن", href: "/about" },
              { label: "التوصيل", href: "/delivery" },
              { label: "سياسة الخصوصية", href: "/privacy" },
              { label: "الأحكام والشروط", href: "/terms" },
              { label: "حسابي", href: "/account" },
              { label: "سجل الطلبات", href: "/account/orders" },
              { label: "الاستبدال والإرجاع", href: "/returns" },
            ].map((link) => (
              <li key={link.href}>
                <LocaleLink href={link.href} className="text-white/70 transition-colors hover:text-white">
                  {t(link.label)}
                </LocaleLink>
              </li>
            ))}
          </ul>
        </div>

        <div className="space-y-3">
          <p className="text-sm font-semibold text-white">{t("خدمة العملاء")}</p>
          <ul className="space-y-2 text-xs">
            {[
              { label: "تواصل معنا", href: "/contact" },
              { label: "مرتجعات", href: "/returns/request" },
              { label: "خريطة الموقع", href: "/sitemap" },
              { label: "العلامات التجارية", href: "/brands" },
            ].map((link) => (
              <li key={link.href}>
                <LocaleLink href={link.href} className="text-white/70 transition-colors hover:text-white">
                  {t(link.label)}
                </LocaleLink>
              </li>
            ))}
            {/* Kept as the old footer has it: this line is plain text there, with no
                address behind it, so it stays text here rather than becoming a dead link. */}
            <li className="text-white/70">مروج الصاروج للتجارة (1280009)</li>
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

          {/* The shop's accounts, the same eight the old footer carries. */}
          <ul className="flex flex-wrap items-center gap-2 pt-1">
            {SOCIALS.map((social) => (
              <li key={social.key}>
                <a
                  href={social.href}
                  target="_blank"
                  rel="noreferrer noopener"
                  aria-label={social.label}
                  title={social.label}
                  className="flex size-8 items-center justify-center rounded-full bg-white/10 text-white/80 transition-colors hover:bg-white/20 hover:text-white"
                >
                  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden className="size-4">
                    <path d={social.path} />
                  </svg>
                </a>
              </li>
            ))}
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
