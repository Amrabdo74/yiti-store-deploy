import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { sellerBlogCommentsRequest } from "@/lib/api/vendor";
import { getVendorProfile, vendorToken } from "@/lib/vendor-session";
import { EmptyState, PageHeader, StatusPill, tableHead, tableWrap, td, th } from "../../admin/ui";

export const metadata: Metadata = { title: "تعليقات المدونة" };
export const instant = false;

function day(iso: string) {
  const value = new Date(iso);
  return Number.isNaN(value.getTime()) ? "—" : value.toISOString().slice(0, 10);
}

/** The comments customers left on this shop's posts. */
export default async function SellerBlogCommentsPage() {
  const profile = await getVendorProfile();
  if (!profile) redirect("/seller/login");
  const token = await vendorToken();
  if (!token) redirect("/seller/login");

  let items: Awaited<ReturnType<typeof sellerBlogCommentsRequest>>["items"] = [];
  try {
    items = (await sellerBlogCommentsRequest(token)).items;
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) redirect("/seller/login");
    throw error;
  }

  return (
    <>
      <PageHeader title="تعليقات المدونة" meta={`${items.length} تعليق.`} />
      {items.length === 0 ? (
        <EmptyState>مفيش تعليقات لسه.</EmptyState>
      ) : (
        <div className={tableWrap}>
          <table className="w-full text-sm">
            <thead className={tableHead}>
              <tr>
                <th className={th}>المقال</th>
                <th className={th}>الاسم</th>
                <th className={th}>التعليق</th>
                <th className={th}>الحالة</th>
                <th className={th}>التاريخ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {items.map((row) => (
                <tr key={row.id}>
                  <td className={td} data-label="المقال">{row.post}</td>
                  <td className={td} data-label="الاسم">
                    <p className="text-ink">{row.name || "—"}</p>
                    <p className="text-xs text-muted" dir="ltr">{row.email}</p>
                  </td>
                  <td className={td} data-label="التعليق">{row.text}</td>
                  <td className={td} data-label="الحالة">
                    <StatusPill tone={row.status ? "ok" : "warn"}>{row.status ? "منشور" : "موقوف"}</StatusPill>
                  </td>
                  <td className={td} data-label="التاريخ" dir="ltr">{day(row.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
