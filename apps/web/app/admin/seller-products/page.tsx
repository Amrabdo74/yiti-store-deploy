import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { adminSellerProducts, adminState } from "@/lib/api/admin";
import { SafeImage } from "@/components/store/safe-image";
import { productImageUrl } from "@/lib/images";
import { EmptyState, ErrorNote, PageHeader, StatusPill, tableHead, tableWrap, td, th } from "../ui";

export const metadata: Metadata = { title: "منتجات البائع" };
export const instant = false;

/** The products sellers list in the store, in the old admin's own columns. */
export default async function SellerProductsPage() {
  const state = await adminState();
  if (!state) redirect("/admin/login");
  if (state.setupRequired) redirect("/admin/setup");
  if (!state.signedIn) redirect("/admin/login");

  let rows: Awaited<ReturnType<typeof adminSellerProducts>>["rows"] = [];
  let failed = false;
  try {
    ({ rows } = await adminSellerProducts());
  } catch (failure) {
    if (failure instanceof ApiError && failure.status === 401) redirect("/admin/login");
    failed = true;
  }

  return (
    <div className="space-y-4">
      <PageHeader title="منتجات البائع" meta={`${rows.length} منتج`} />

      {failed ? <ErrorNote>تعذّر قراءة منتجات البائعين.</ErrorNote> : null}
      {rows.length === 0 && !failed ? <EmptyState>مفيش منتجات بائعين.</EmptyState> : null}

      {rows.length > 0 ? (
        <div className={tableWrap}>
          <table className="w-full text-sm">
            <thead className={tableHead}>
              <tr>
                <th className={th}>صور المنتج</th>
                <th className={th}>اسم المنتج</th>
                <th className={th}>اسم البائع</th>
                <th className={th}>نموذج</th>
                <th className={th}>السعر</th>
                <th className={th}>كمية</th>
                <th className={th}>الحالة</th>
                <th className={th}>حالة الموافقة</th>
                <th className={th}>عمل</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map((row) => (
                <tr key={row.id}>
                  <td className={td} data-label="صور المنتج">
                    <span className="flex size-9 items-center justify-center overflow-hidden rounded-[var(--radius-control)] border border-line bg-canvas">
                      <SafeImage
                        src={productImageUrl(row.image)}
                        alt=""
                        className="size-full object-cover"
                        logoClassName="size-5 opacity-40"
                      />
                    </span>
                  </td>
                  <td className={`${td} text-ink`} dir="auto" data-label="اسم المنتج">{row.name || "—"}</td>
                  <td className={`${td} text-ink-soft`} dir="auto" data-label="اسم البائع">{row.seller || "—"}</td>
                  <td className={`${td} text-ink-soft`} dir="ltr" data-label="نموذج">{row.model || "—"}</td>
                  <td className={`${td} text-ink-soft`} dir="ltr" data-label="السعر">{row.price}</td>
                  <td className={`${td} text-ink-soft`} dir="ltr" data-label="كمية">{row.quantity}</td>
                  <td className={td} data-label="الحالة">
                    <StatusPill tone={row.status ? "ok" : "neutral"}>{row.status ? "مفعّل" : "موقوف"}</StatusPill>
                  </td>
                  <td className={td} data-label="حالة الموافقة">
                    <StatusPill tone={row.approved ? "ok" : "warn"}>{row.approved ? "موافق عليه" : "بانتظار الموافقة"}</StatusPill>
                  </td>
                  <td className={td} data-label="عمل">
                    <Link href={`/admin/products/${row.productId}`} className="text-brand-700 hover:underline">
                      تحرير
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </div>
  );
}
