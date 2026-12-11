"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { CartLink } from "./cart-link";

type NavCategory = { id: number; name: string };

const LINKS = [
  { href: "/products", label: "كل المنتجات" },
  { href: "/#new-products", label: "وصل حديثًا" },
  { href: "/brands", label: "البراندات" },
  { href: "/account", label: "حسابي" },
  { href: "/cart", label: "السلة" },
];

/**
 * Narrow-viewport navigation.
 *
 * Icon buttons only: a menu that opens a drawer, a search toggle, the account
 * link and the cart. The drawer closes on the X, on a tap outside, on Escape
 * and on any route change, and it locks the page scroll while it is open.
 */
export function MobileNav() {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [categories, setCategories] = useState<NavCategory[] | null>(null);
  const searchInput = useRef<HTMLInputElement>(null);

  // Any navigation closes the drawer and the search field.
  useEffect(() => {
    setMenuOpen(false);
    setSearchOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [menuOpen]);

  useEffect(() => {
    if (!menuOpen || categories !== null) return;
    let active = true;

    fetch("/api/nav-categories")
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
  }, [menuOpen, categories]);

  useEffect(() => {
    if (searchOpen) searchInput.current?.focus();
  }, [searchOpen]);

  useEffect(() => {
    if (!menuOpen && !searchOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
        setSearchOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen, searchOpen]);

  const iconClass =
    "flex h-9 w-9 items-center justify-center rounded-[var(--radius-control)] text-white/85 transition-colors hover:bg-white/10 hover:text-white";

  return (
    <div className="flex items-center gap-1 md:hidden">
      <button
        type="button"
        onClick={() => setMenuOpen(true)}
        aria-label="القائمة"
        aria-expanded={menuOpen}
        className={iconClass}
      >
        <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className="h-5 w-5">
          <path d="M3 5h14M3 10h14M3 15h14" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      </button>

      <button
        type="button"
        onClick={() => setSearchOpen((open) => !open)}
        aria-label="البحث"
        aria-expanded={searchOpen}
        className={iconClass}
      >
        <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className="h-5 w-5">
          <circle cx="9" cy="9" r="5.5" stroke="currentColor" strokeWidth="1.6" />
          <path d="M13.2 13.2L17 17" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      </button>

      <Link href="/account" aria-label="حسابي" className={iconClass}>
        <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className="h-5 w-5">
          <circle cx="10" cy="7" r="3.2" stroke="currentColor" strokeWidth="1.6" />
          <path d="M4 17c0-3 2.7-4.6 6-4.6s6 1.6 6 4.6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      </Link>

      <CartLink />

      {searchOpen ? (
        <form
          action="/search"
          method="get"
          role="search"
          className="absolute inset-x-0 top-full border-b border-brand-900/40 bg-brand-900 px-4 py-3"
        >
          <label htmlFor="mobile-search" className="sr-only">
            البحث في المتجر
          </label>
          <div className="relative">
            <input
              ref={searchInput}
              id="mobile-search"
              type="search"
              name="q"
              placeholder="ابحث عن منتج أو كود…"
              className="h-10 w-full rounded-[var(--radius-control)] border border-white/15 bg-white/10 ps-3 pe-10 text-sm text-white placeholder:text-white/55 focus:border-white/40 focus:outline-none"
            />
            <button
              type="submit"
              aria-label="بحث"
              className="absolute inset-y-0 end-0 flex w-10 items-center justify-center text-white/70 hover:text-white"
            >
              <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className="h-4 w-4">
                <circle cx="9" cy="9" r="5.5" stroke="currentColor" strokeWidth="1.6" />
                <path d="M13.2 13.2L17 17" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
              </svg>
            </button>
          </div>
        </form>
      ) : null}

      {menuOpen ? (
        <div className="fixed inset-0 z-50 md:hidden">
          <button
            type="button"
            aria-label="إغلاق القائمة"
            onClick={() => setMenuOpen(false)}
            className="absolute inset-0 bg-black/50"
          />
          <div className="absolute inset-y-0 end-0 flex w-[85%] max-w-xs flex-col bg-surface text-ink shadow-xl">
            <div className="flex items-center justify-between border-b border-line px-4 py-3">
              <span className="text-sm font-semibold">القائمة</span>
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                aria-label="إغلاق"
                className="flex h-9 w-9 items-center justify-center rounded-[var(--radius-control)] text-ink-soft hover:bg-canvas"
              >
                <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className="h-5 w-5">
                  <path d="M5 5l10 10M15 5L5 15" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                </svg>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto overscroll-contain px-4 py-4">
              <p className="mb-2 text-xs font-semibold text-muted">الأقسام</p>
              {categories === null ? (
                <div className="space-y-2">
                  {Array.from({ length: 6 }, (_, index) => (
                    <div key={index} className="h-4 w-2/3 animate-pulse rounded bg-canvas" />
                  ))}
                </div>
              ) : categories.length === 0 ? (
                <p className="text-sm text-muted">مفيش أقسام متاحة دلوقتي.</p>
              ) : (
                <ul className="space-y-1">
                  {categories.map((category) => (
                    <li key={category.id}>
                      <Link
                        href={`/category/${category.id}`}
                        className="block rounded-[var(--radius-control)] px-2 py-2 text-sm text-ink-soft hover:bg-canvas hover:text-ink"
                      >
                        {category.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}

              <div className="mt-5 border-t border-line pt-4">
                <p className="mb-2 text-xs font-semibold text-muted">المتجر</p>
                <ul className="space-y-1">
                  {LINKS.map((link) => (
                    <li key={link.href}>
                      <Link
                        href={link.href}
                        className="block rounded-[var(--radius-control)] px-2 py-2 text-sm text-ink-soft hover:bg-canvas hover:text-ink"
                      >
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
