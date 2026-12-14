import { redirect } from "next/navigation";

/** نوع الضريبة: the old screen, on its own route; the page behind it holds both lists. */
export default function AdminTaxClassesPage() {
  redirect("/admin/taxes?section=classes");
}
