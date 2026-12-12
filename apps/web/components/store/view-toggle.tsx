"use client";

import { useLocale, useT } from "@/lib/i18n/context";
import { localeHref } from "@/lib/i18n/config";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { catalogHref, type CatalogFilters } from "@/lib/catalog-params";

/**
 * Grid or list, as the old toolbar offers it.
 *
 * The choice lives in the URL like the rest of the listing, so a shared link
 * opens in the view the sender was looking at.
 */
export function ViewToggle({ pathname, filters }: { pathname: string; filters: CatalogFilters }) {
  const router = useRouter();
  const locale = useLocale();
  const t = useT();
  const [isPending, startTransition] = useTransition();

  const go = (view: "grid" | "list") => {
    if (view === filters.view) return;
    const href = catalogHref(pathname, { ...filters, view, page: 1 });
    startTransition(() => router.push(localeHref(locale, href), { scroll: false }));
  };

  const button = (view: "grid" | "list", label: string, icon: React.ReactNode) => (
    <button
      type="button"
      onClick={() => go(view)}
      aria-pressed={filters.view === view}
      aria-label={label}
      title={label}
      disabled={isPending}
      className={
        filters.view === view
          ? "flex h-9 w-9 items-center justify-center border border-brand-700 bg-brand-50 text-brand-800"
          : "flex h-9 w-9 items-center justify-center border border-line bg-surface text-ink-soft hover:border-ink-soft/60"
      }
    >
      {icon}
    </button>
  );

  return (
    <div className="flex items-center gap-2">
      <span className="hidden whitespace-nowrap text-sm text-muted sm:inline">{t("العرض:")}</span>
      <div className="flex">
        {button(
          "grid",
          t("شبكة"),
          <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className="h-4 w-4">
            <rect x="3" y="3" width="6" height="6" stroke="currentColor" strokeWidth="1.5" />
            <rect x="11" y="3" width="6" height="6" stroke="currentColor" strokeWidth="1.5" />
            <rect x="3" y="11" width="6" height="6" stroke="currentColor" strokeWidth="1.5" />
            <rect x="11" y="11" width="6" height="6" stroke="currentColor" strokeWidth="1.5" />
          </svg>,
        )}
        {button(
          "list",
          t("قائمة"),
          <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className="h-4 w-4">
            <path d="M3 5h14M3 10h14M3 15h14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>,
        )}
      </div>
    </div>
  );
}
