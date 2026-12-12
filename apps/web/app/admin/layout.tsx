import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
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
        <div className="md:flex">
          <AdminNav />
          <main className="min-w-0 flex-1">
            <div className="mx-auto w-full max-w-[1200px] px-4 py-5 sm:px-6 sm:py-6">{children}</div>
          </main>
        </div>
      </body>
    </html>
  );
}
