import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "../globals.css";
import { adminState } from "@/lib/api/admin";
import { AdminNav } from "./nav";

export const metadata: Metadata = {
  title: { default: "لوحة التحكم | يتي", template: "%s | لوحة التحكم" },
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
 * The admin shell.
 *
 * It is its own root layout: the dashboard is Arabic and right-to-left, and it
 * must not inherit the storefront header, footer or locale routing.
 */
export default async function AdminLayout({ children }: { children: ReactNode }) {
  // The rail shows only the screens this admin's group may open, which is what
  // the old admin does; a failed state call hides nothing rather than locking
  // the owner out of his own dashboard.
  const state = await adminState().catch(() => null);
  const allowed = state?.signedIn ? (state.routes ?? null) : null;

  return (
    <html lang="ar" dir="rtl">
      <body className="min-h-screen bg-canvas text-ink antialiased">
        <div className="md:flex">
          <AdminNav allowed={allowed} />
          <main className="min-w-0 flex-1">
            <div className="mx-auto w-full max-w-[1200px] px-4 py-5 sm:px-6 sm:py-6">{children}</div>
          </main>
        </div>
      </body>
    </html>
  );
}
