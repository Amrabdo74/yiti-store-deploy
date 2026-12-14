import { redirect } from "next/navigation";

/** سعر الضريبة: the old screen, on its own route; the page behind it holds both lists. */
export default function AdminTaxRatesPage() {
  redirect("/admin/taxes?section=rates");
}
