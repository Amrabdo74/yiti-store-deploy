"use client";

import { LanguageSwitcher } from "./language-switcher";
import { useLocale, useT } from "@/lib/i18n/context";
import { LocaleLink } from "@/lib/i18n/link";
import { useEffect, useState } from "react";

type NavCategory = { id: number; name: string; children: { id: number; name: string }[] };

const STORE_LINKS = [
  { href: "/stores", label: "المتاجر" },
  { href: "/offers", label: "العروض" },
  { href: "/products", label: "كل المنتجات" },
  { href: "/#new-products", label: "وصل حديثًا" },
  { href: "/brands", label: "البراندات" },
  { href: "/cart", label: "السلة" },
];

/**
 * The store menu: one icon that opens the whole category tree.
 *
 * Every top-level category is listed with its children; a category that has
 * children expands in place and a leaf navigates to its listing. The panel
 * scrolls on its own, locks the page scroll while open, and closes on the X, on
 * a tap outside, on Escape and when a link inside it is followed.
 */
export function SiteMenu({ variant }: { variant: "mobile" | "mobile-labeled" | "desktop" | "plain" }) {
  const t = useT();
  const locale = useLocale();
  const [open, setOpen] = useState(false);
  const [categories, setCategories] = useState<NavCategory[] | null>(null);
  const [expanded, setExpanded] = useState<number | null>(null);

  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [open]);

  useEffect(() => {
    if (!open || categories !== null) return;
    let active = true;

    fetch(`/api/nav-categories?lang=${locale}`)
      .then((response) => response.json())
      .then((data: { categories?: NavCategory[] }) => {
        if (active) setCategories(data.categories ?? []);
      })
      .catch(() => {
        if (active) setCategories([]);
      });

    return () => {
      active = false;
    };
  }, [open, categories]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const triggerClass =
    variant === "mobile"
      ? "flex h-10 w-10 items-center justify-center rounded-[var(--radius-control)] text-white/85 transition-colors hover:bg-white/10 hover:text-white"
      : variant === "mobile-labeled"
        ? // A phone shows the word too: the grid icon alone was not read as "all
          // the categories", and it is the one control the whole catalogue hangs on.
          "flex h-10 items-center gap-1.5 rounded-[var(--radius-control)] px-2 text-xs font-medium text-white/90 transition-colors hover:bg-white/10 hover:text-white"
        : "flex items-center gap-1.5 whitespace-nowrap rounded-[var(--radius-control)] px-3 py-2 text-sm text-white/85 transition-colors hover:bg-white/10 hover:text-white";
  const label = variant === "mobile" ? t("الأقسام والقائمة") : t("الأقسام");

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={label}
        aria-expanded={open}
        className={triggerClass}
      >
        {variant === "mobile" ? (
          <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className="h-5 w-5">
            <path d="M3 5h14M3 10h14M3 15h14" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          </svg>
        ) : variant === "mobile-labeled" ? (
          <>
            <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className="h-5 w-5">
              <path d="M3 4h6v6H3zM11 4h6v6h-6zM3 12h6v6H3zM11 12h6v6h-6z" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
            </svg>
            <span>{t("الأقسام")}</span>
          </>
        ) : (
          <span>{t("الأقسام")}</span>
        )}
      </button>

      {open ? (
        <div className="fixed inset-0 z-50">
          <button
            type="button"
            aria-label={t("إغلاق القائمة")}
            onClick={() => setOpen(false)}
            className="absolute inset-0 bg-black/50"
          />
          <div className="absolute inset-y-0 end-0 flex w-[88%] max-w-sm flex-col bg-surface text-ink shadow-xl">
            <div className="flex items-center justify-between border-b border-line px-4 py-3">
              <span className="text-sm font-semibold">{t("الأقسام")}</span>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label={t("إغلاق")}
                className="flex h-9 w-9 items-center justify-center rounded-[var(--radius-control)] text-ink-soft hover:bg-canvas"
              >
                <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className="h-5 w-5">
                  <path d="M5 5l10 10M15 5L5 15" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                </svg>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto overscroll-contain px-2 py-3">
              {categories === null ? (
                <div className="space-y-2 px-2">
                  {Array.from({ length: 8 }, (_, index) => (
                    <div key={index} className="h-4 w-2/3 animate-pulse rounded bg-canvas" />
                  ))}
                </div>
              ) : categories.length === 0 ? (
                <p className="px-2 text-sm text-muted">مفيش أقسام متاحة دلوقتي.</p>
              ) : (
                <ul>
                  {categories.map((category) => {
                    const isOpen = expanded === category.id;
                    const hasChildren = category.children.length > 0;

                    return (
                      <li key={category.id} className="border-b border-line/60 last:border-0">
                        {/* The whole row is the control: the name opens a parent and
                            navigates a leaf, the chevron is only its indicator. */}
                        {hasChildren ? (
                          <button
                            type="button"
                            onClick={() => setExpanded(isOpen ? null : category.id)}
                            aria-expanded={isOpen}
                            className="flex w-full items-center justify-between gap-2 rounded-[var(--radius-control)] px-2 py-2.5 text-start text-sm text-ink-soft transition-colors hover:bg-canvas hover:text-ink active:bg-canvas"
                          >
                            <span>{category.name}</span>
                            <svg
                              viewBox="0 0 20 20"
                              fill="none"
                              aria-hidden="true"
                              className={`h-4 w-4 shrink-0 transition-transform ${isOpen ? "rotate-180" : ""}`}
                            >
                              <path d="M5 8l5 5 5-5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                            </svg>
                          </button>
                        ) : (
                          <LocaleLink
                            href={`/category/${category.id}`}
                            onClick={() => setOpen(false)}
                            className="flex w-full items-center justify-between gap-2 rounded-[var(--radius-control)] px-2 py-2.5 text-sm text-ink-soft transition-colors hover:bg-canvas hover:text-ink active:bg-canvas"
                          >
                            <span>{category.name}</span>
                          </LocaleLink>
                        )}

                        {hasChildren && isOpen ? (
                          <ul className="pb-2 ps-4">
                            {category.children.map((child) => (
                              <li key={child.id}>
                                <LocaleLink
                                  href={`/category/${child.id}`}
                                  onClick={() => setOpen(false)}
                                  className="block px-2 py-2 text-sm text-muted hover:text-ink"
                                >
                                  {child.name}
                                </LocaleLink>
                              </li>
                            ))}
                          </ul>
                        ) : null}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            <div className="border-t border-line px-2 py-3">
              <div className="px-2 pb-3">
                <LanguageSwitcher />
              </div>
              <ul>
                <li>
                  <LocaleLink
                    href="/account"
                    onClick={() => setOpen(false)}
                    className="block px-2 py-2.5 text-sm text-ink-soft hover:text-ink"
                  >
                    حسابي
                  </LocaleLink>
                </li>
                {STORE_LINKS.map((link) => (
                  <li key={link.href}>
                    <LocaleLink
                      href={link.href}
                      onClick={() => setOpen(false)}
                      className="block px-2 py-2.5 text-sm text-ink-soft hover:text-ink"
                    >
                      {t(link.label)}
                    </LocaleLink>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
