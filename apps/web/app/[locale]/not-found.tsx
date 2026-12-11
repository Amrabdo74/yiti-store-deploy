"use client";

import { LocaleLink } from "@/lib/i18n/link";
import { usePathname } from "next/navigation";
import { translate } from "@/lib/i18n/dictionaries";
import { normalizeLocale } from "@/lib/i18n/config";
import { buttonClasses } from "@/components/ui/button";

export default function NotFound() {
  // The not-found shell is prerendered once, so the language comes from the
  // path the visitor is actually on rather than from a request header.
  const pathname = usePathname() ?? "/";
  const locale = normalizeLocale(pathname.split("/")[1] ?? "ar");
  const t = (source: string) => translate(locale, source);
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col items-center justify-center gap-4 px-4 py-24 text-center">
      <p className="text-sm font-medium text-brand-700">404</p>
      <h1 className="text-2xl font-semibold text-ink sm:text-3xl">{t("الصفحة مش موجودة")}</h1>
      <p className="max-w-md text-sm leading-7 text-muted">
        {t("الرابط اللي فتحته مش موجود، أو المنتج/القسم اتشال من المتجر.")}
      </p>
      <div className="mt-2 flex flex-wrap items-center justify-center gap-3">
        <LocaleLink href="/" className={buttonClasses()}>
          {t("الرئيسية")}
        </LocaleLink>
        <LocaleLink href="/products" className={buttonClasses({ variant: "outline" })}>
          {t("كل المنتجات")}
        </LocaleLink>
      </div>
    </div>
  );
}
