import { redirect } from "next/navigation";

// A redirect is runtime work, so the route must not be prerendered at build time.
export const instant = false;

/** نوع الضريبة: the old screen, on its own route; the page behind it holds both lists. */
export default function AdminTaxClassesPage() {
  redirect("/admin/taxes?section=classes");
}
