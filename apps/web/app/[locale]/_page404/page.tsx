import type { Metadata } from "next";
import NotFound from "../not-found";

/**
 * The 404 page, rendered on its own so it can answer with a 404 status.
 *
 * The middleware asks for this page and hands its HTML back to the visitor with the status of a
 * missing page. It is the store's own 404 — the old store's words, layout, category list,
 * «متابعة» and picture — because it is the same component `not-found.tsx` renders.
 */
export const instant = false;

export const metadata: Metadata = {
  title: "الصفحة مش موجودة",
  robots: { index: false, follow: false },
};

export default function Page404() {
  return <NotFound />;
}
