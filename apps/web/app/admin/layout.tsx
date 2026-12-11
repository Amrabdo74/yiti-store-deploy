import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import "../globals.css";
import { AdminNav } from "./nav";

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
        <header className="sticky top-0 z-20 border-b border-line bg-surface/95 backdrop-blur">
          <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2.5">
            <Link href="/admin/orders" className="text-sm font-semibold text-brand-800">
              لوحة تحكم يتي
            </Link>
            <AdminNav />
          </div>
        </header>
        <main className="mx-auto w-full max-w-6xl px-4 py-6">{children}</main>
      </body>
    </html>
  );
}
