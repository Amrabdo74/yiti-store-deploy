import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "../globals.css";
import { SellerNav, SellerRail } from "./nav";
import { getVendorProfile } from "@/lib/vendor-session";

export const metadata: Metadata = {
  title: { default: "لوحة البائع | يتي", template: "%s | لوحة البائع" },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1 };

/**
 * Both shells read the visitor's session to draw their navigation, so they are
 * render-on-demand: prerendering one would bake a signed-out rail into the
 * build. tools/check-prerender.mjs holds this line.
 */
export const instant = false;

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
        <SellerNav signedIn={Boolean(profile)} storeName={profile?.store?.name ?? undefined} />
        <div className="md:flex md:flex-row-reverse">
          {profile ? <SellerRail /> : null}
          <main className="min-w-0 flex-1 px-4 py-5 pb-10 md:px-6">
            <div className="mx-auto w-full max-w-5xl">{children}</div>
          </main>
        </div>
      </body>
    </html>
  );
}
