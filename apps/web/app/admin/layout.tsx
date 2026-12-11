import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import "../globals.css";

export const metadata: Metadata = {
  title: { default: "لوحة التحكم | يتي", template: "%s | لوحة التحكم" },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1 };

/**
 * The admin shell.
 *
 * It is its own root layout: the dashboard is Arabic and right-to-left, and it
 * must not inherit the storefront header, footer or locale routing.
 */
export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ar" dir="rtl">
      <body className="min-h-screen bg-canvas text-ink antialiased">
        <header className="border-b border-line bg-surface">
          <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center gap-4 px-4 py-3">
            <Link href="/admin/orders" className="text-sm font-semibold text-brand-800">
              لوحة تحكم يتي
            </Link>
            <nav className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-ink-soft">
              <Link href="/admin/orders" className="hover:text-brand-800">الطلبات</Link>
              <Link href="/admin/products" className="hover:text-brand-800">المنتجات</Link>
              <Link href="/admin/reviews" className="hover:text-brand-800">التقييمات</Link>
              <Link href="/admin/returns" className="hover:text-brand-800">المرتجعات</Link>
            </nav>
          </div>
        </header>
        <main className="mx-auto w-full max-w-6xl px-4 py-6">{children}</main>
      </body>
    </html>
  );
}
