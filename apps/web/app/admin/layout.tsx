import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "../globals.css";
import { AdminNav } from "./nav";
import { adminState } from "@/lib/api/admin";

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
export default async function AdminLayout({ children }: { children: ReactNode }) {
  const state = await adminState().catch(() => null);
  const username = state?.admin?.username ?? "";
  return (
    <html lang="ar" dir="rtl">
      <body className="min-h-screen bg-canvas text-ink antialiased">
        <AdminNav username={username} />
        <main className="mx-auto w-full max-w-6xl px-4 py-5 pb-24 md:pb-8">{children}</main>
      </body>
    </html>
  );
}
