import Link from "next/link";
import { siteConfig } from "@/lib/site";

const NAV = [
  { href: "/products", label: "كل المنتجات" },
  { href: "/#categories", label: "الأقسام" },
  { href: "/#new-products", label: "وصل حديثًا" },
];

/**
 * Store header: brand, a search field that submits to /search, and the main
 * links. On small screens the links become a scrollable chip row under the
 * search box, so nothing wraps or overflows at 390px.
 */
export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-canvas/90 backdrop-blur">
      <div className="mx-auto w-full max-w-6xl px-4 py-3">
        <div className="flex items-center gap-3">
          <Link href="/" className="flex shrink-0 items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-700 text-sm font-semibold text-white">
              {siteConfig.name.slice(0, 1)}
            </span>
            <span className="hidden flex-col leading-tight sm:flex">
              <span className="text-base font-semibold text-ink">{siteConfig.name}</span>
              <span className="text-[11px] text-muted">{siteConfig.nameEn}</span>
            </span>
          </Link>

          <form action="/search" method="get" role="search" className="min-w-0 flex-1">
            <label htmlFor="header-search" className="sr-only">
              البحث في المتجر
            </label>
            <div className="relative">
              <input
                id="header-search"
                type="search"
                name="q"
                placeholder="ابحث عن منتج أو كود…"
                className="h-10 w-full rounded-[var(--radius-control)] border border-line-strong bg-surface ps-3 pe-10 text-sm text-ink transition-colors placeholder:text-muted hover:border-ink-soft/60 focus:border-brand-500 focus:outline-none"
              />
              <button
                type="submit"
                aria-label="بحث"
                className="absolute inset-y-0 end-0 flex w-10 items-center justify-center text-muted transition-colors hover:text-brand-800"
              >
                <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className="h-4 w-4">
                  <circle cx="9" cy="9" r="5.5" stroke="currentColor" strokeWidth="1.6" />
                  <path d="M13.2 13.2L17 17" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                </svg>
              </button>
            </div>
          </form>

          <nav aria-label="التنقل الرئيسي" className="hidden items-center gap-1 text-sm md:flex">
            {NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="whitespace-nowrap rounded-[var(--radius-control)] px-3 py-2 text-ink-soft transition-colors hover:bg-brand-50 hover:text-brand-800"
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </div>

        <nav aria-label="روابط المتجر" className="mt-2 flex gap-1 overflow-x-auto text-sm md:hidden">
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="whitespace-nowrap rounded-full border border-line bg-surface px-3 py-1.5 text-xs text-ink-soft transition-colors hover:border-line-strong hover:text-brand-800"
            >
              {item.label}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}
