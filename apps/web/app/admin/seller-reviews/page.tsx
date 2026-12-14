import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { adminSellerReviews, adminState } from "@/lib/api/admin";
import { EmptyState, ErrorNote, PageHeader, StatusPill, tableHead, tableWrap, td, th, when } from "../ui";

export const metadata: Metadata = { title: "تقييمات البائع" };
export const instant = false;

/** What customers said about a seller's store. */
export default async function SellerReviewsPage() {
  const state = await adminState();
  if (!state) redirect("/admin/login");
  if (state.setupRequired) redirect("/admin/setup");
  if (!state.signedIn) redirect("/admin/login");

  let rows: Awaited<ReturnType<typeof adminSellerReviews>>["rows"] = [];
  let failed = false;
  try {
    ({ rows } = await adminSellerReviews());
  } catch (failure) {
    if (failure instanceof ApiError && failure.status === 401) redirect("/admin/login");
    failed = true;
  }

  return (
    <div className="space-y-4">
      <PageHeader title="تقييمات البائع" meta={`${rows.length} تقييم`} />

      {failed ? <ErrorNote>تعذّر قراءة تقييمات البائعين.</ErrorNote> : null}
      {rows.length === 0 && !failed ? <EmptyState>مفيش تقييمات بائعين.</EmptyState> : null}

      {rows.length > 0 ? (
        <div className={tableWrap}>
          <table className="w-full text-sm">
            <thead className={tableHead}>
              <tr>
                <th className={th}>اسم العميل</th>
                <th className={th}>اسم المتجر</th>
                <th className={th}>اسم</th>
                <th className={th}>تصنيف</th>
                <th className={th}>الحالة</th>
                <th className={th}>تاريخ الإضافة</th>
                <th className={th}>عمل</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map((row) => (
                <tr key={row.id}>
                  <td className={`${td} text-ink`} dir="auto" data-label="اسم العميل">{row.customer || "—"}</td>
                  <td className={`${td} text-ink-soft`} dir="auto" data-label="اسم المتجر">{row.store || "—"}</td>
                  <td className={`${td} text-ink-soft`} dir="auto" data-label="اسم">{row.title || "—"}</td>
                  <td className={`${td} text-warn-700`} dir="ltr" data-label="تصنيف">
                    {"★".repeat(Math.max(1, Math.min(5, row.rating)))}
                  </td>
                  <td className={td} data-label="الحالة">
                    <StatusPill tone={row.status ? "ok" : "warn"}>{row.status ? "معتمد" : "بانتظار الاعتماد"}</StatusPill>
                  </td>
                  <td className={`${td} whitespace-nowrap text-xs text-ink-soft`} dir="ltr" data-label="تاريخ الإضافة">
                    {when(row.dateAdded)}
                  </td>
                  <td className={td} data-label="عمل">
                    <span className="text-xs text-muted">—</span>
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
