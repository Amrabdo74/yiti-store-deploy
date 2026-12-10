import Link from "next/link";
import { siteConfig } from "@/lib/site";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-canvas/85 backdrop-blur">
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-6 px-4 py-3">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-700 text-sm font-semibold text-white">
            {siteConfig.name.slice(0, 1)}
          </span>
          <span className="flex flex-col leading-tight">
            <span className="text-base font-semibold text-ink">{siteConfig.name}</span>
            <span className="text-[11px] text-muted">{siteConfig.nameEn}</span>
          </span>
        </Link>

        <nav aria-label="التنقل الرئيسي" className="flex items-center gap-1 text-sm">
          <Link
            href="/"
            className="rounded-[var(--radius-control)] px-3 py-2 text-ink-soft transition-colors hover:bg-brand-50 hover:text-brand-800"
          >
            الرئيسية
          </Link>
          <Link
            href="/#categories"
            className="rounded-[var(--radius-control)] px-3 py-2 text-ink-soft transition-colors hover:bg-brand-50 hover:text-brand-800"
          >
            الأقسام
          </Link>
          <Link
            href="/#new-products"
            className="rounded-[var(--radius-control)] px-3 py-2 text-ink-soft transition-colors hover:bg-brand-50 hover:text-brand-800"
          >
            وصل حديثًا
          </Link>
        </nav>
      </div>
    </header>
  );
}
