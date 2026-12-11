import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "../globals.css";
import { SellerNav } from "./nav";
import { getVendorProfile } from "@/lib/vendor-session";

export const metadata: Metadata = {
  title: { default: "لوحة البائع | يتي", template: "%s | لوحة البائع" },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1 };

/**
 * The seller shell.
 *
 * Its own root layout for the same reason the admin one is: the seller panel is
 * Arabic and right-to-left and must not inherit the storefront's header,
 * footer or locale routing.
 */
export default async function SellerLayout({ children }: { children: ReactNode }) {
  const profile = await getVendorProfile();
  return (
    <html lang="ar" dir="rtl">
      <body className="min-h-screen bg-canvas text-ink antialiased">
        <SellerNav signedIn={Boolean(profile)} />
        <main className="mx-auto w-full max-w-5xl px-4 py-5 pb-10">{children}</main>
      </body>
    </html>
  );
}
