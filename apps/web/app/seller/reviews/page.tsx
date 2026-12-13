import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { sellerReviewsRequest } from "@/lib/api/vendor";
import { getVendorProfile, vendorToken } from "@/lib/vendor-session";
import { EmptyState, PageHeader, StatusPill, tableHead, tableWrap, td, th } from "../../admin/ui";

export const metadata: Metadata = { title: "التقييمات" };
export const instant = false;

function day(iso: string) {
  const value = new Date(iso);
  return Number.isNaN(value.getTime()) ? "—" : value.toISOString().slice(0, 10);
}

/** What customers wrote about this shop, newest first. */
export default async function SellerReviewsPage() {
  const profile = await getVendorProfile();
  if (!profile) redirect("/seller/login");
  const token = await vendorToken();
  if (!token) redirect("/seller/login");

  let items: Awaited<ReturnType<typeof sellerReviewsRequest>>["items"] = [];
  try {
    items = (await sellerReviewsRequest(token)).items;
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) redirect("/seller/login");
    throw error;
  }

  return (
    <>
      <PageHeader title="التقييمات" meta={`${items.length} تقييم على متجرك.`} />
      {items.length === 0 ? (
        <EmptyState>مفيش تقييمات لسه.</EmptyState>
      ) : (
        <div className={tableWrap}>
          <table className="w-full text-sm">
            <thead className={tableHead}>
              <tr>
                <th className={th}>العميل</th>
                <th className={th}>العنوان</th>
                <th className={th}>التقييم</th>
                <th className={th}>الحالة</th>
                <th className={th}>التاريخ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {items.map((row) => (
                <tr key={row.id}>
                  <td className={td} data-label="العميل">{row.customer || "—"}</td>
                  <td className={td} data-label="العنوان">
                    <p className="text-ink">{row.title}</p>
                    <p className="text-xs text-muted">{row.description}</p>
                  </td>
                  <td className={td} data-label="التقييم" dir="ltr">{row.rating}/5</td>
                  <td className={td} data-label="الحالة">
                    <StatusPill tone={row.status ? "ok" : "warn"}>{row.status ? "مفعّل" : "موقوف"}</StatusPill>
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
