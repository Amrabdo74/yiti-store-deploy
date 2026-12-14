import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "../globals.css";

export const metadata: Metadata = {
  title: { default: "طباعة | يتي", template: "%s | يتي" },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1 };

/** Shell for the print-only renders: no admin rail, no header, just the sheet. */
export const instant = false;

export default function PrintLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ar" dir="rtl">
      <body className="bg-white text-ink antialiased">{children}</body>
    </html>
  );
}
