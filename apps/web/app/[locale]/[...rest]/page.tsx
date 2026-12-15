import type { Metadata } from "next";
import { notFound } from "next/navigation";

/**
 * A path the store does not serve.
 *
 * The storefront's own 404 page is `app/[locale]/not-found.tsx` — the old store's words,
 * layout, category list, «متابعة» and picture. This route exists so that page can answer
 * with a real 404 status instead of the framework's built-in one: it matches whatever no
 * other route claimed and hands straight over to `notFound()` before rendering anything,
 * so the status is still part of the response and the store's chrome comes with it.
 */
export const instant = false;

export const metadata: Metadata = {
  title: "الصفحة مش موجودة",
  robots: { index: false, follow: false },
};

export default function UnmatchedPath(): never {
  notFound();
}
