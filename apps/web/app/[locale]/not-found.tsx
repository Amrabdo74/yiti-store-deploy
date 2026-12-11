"use client";

import { LocaleLink } from "@/lib/i18n/link";
import { usePathname } from "next/navigation";
import { translate } from "@/lib/i18n/dictionaries";
import { normalizeLocale } from "@/lib/i18n/config";
import { buttonClasses } from "@/components/ui/button";

/**
 * The page a visitor lands on when a link is wrong.
 *
 * It is prerendered once, so the language comes from the path the visitor is on
 * rather than from a request header. The store's own logo, the two ways back
 * into the catalogue and the contact page are all here, in the store's
 * language: a wrong link should still look like the shop.
 */
export default function NotFound() {
  const pathname = usePathname() ?? "/";
  const locale = normalizeLocale(pathname.split("/")[1] ?? "ar");
  const t = (source: string) => translate(locale, source);
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col items-center justify-center gap-5 px-4 py-20 text-center sm:py-28">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/yiti-logo.png" alt="يتي | Yiti" className="h-12 w-auto" />
      <p className="text-xs font-semibold tracking-[0.3em] text-brand-700">404</p>
      <h1 className="text-2xl font-semibold text-ink sm:text-3xl">{t("الصفحة مش موجودة")}</h1>
      <p className="max-w-md text-sm leading-7 text-muted">
        {t("الرابط اللي فتحته مش موجود، أو المنتج/القسم اتشال من المتجر.")}
      </p>
      <div className="mt-1 flex flex-wrap items-center justify-center gap-3">
        <LocaleLink href="/" className={buttonClasses()}>
          {t("الرئيسية")}
        </LocaleLink>
        <LocaleLink href="/products" className={buttonClasses({ variant: "outline" })}>
          {t("كل المنتجات")}
        </LocaleLink>
        <LocaleLink href="/contact" className={buttonClasses({ variant: "outline" })}>
          {t("تواصل معنا")}
        </LocaleLink>
      </div>
      <p className="mt-4 text-xs text-muted" dir="ltr">
        Page not found · Yiti Store
      </p>
    </div>
  );
}
