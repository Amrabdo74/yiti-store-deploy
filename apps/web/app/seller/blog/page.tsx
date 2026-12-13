import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { sellerBlogRequest } from "@/lib/api/vendor";
import { getVendorProfile, vendorToken } from "@/lib/vendor-session";
import { EmptyState, PageHeader, StatusPill, tableHead, tableWrap, td, th } from "../../admin/ui";

export const metadata: Metadata = { title: "المدونة" };
export const instant = false;

function day(iso: string) {
  const value = new Date(iso);
  return Number.isNaN(value.getTime()) ? "—" : value.toISOString().slice(0, 10);
}

/** The shop's blog posts, newest first. */
export default async function SellerBlogPage() {
  const profile = await getVendorProfile();
  if (!profile) redirect("/seller/login");
  const token = await vendorToken();
  if (!token) redirect("/seller/login");

  let items: Awaited<ReturnType<typeof sellerBlogRequest>>["items"] = [];
  try {
    items = (await sellerBlogRequest(token)).items;
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) redirect("/seller/login");
    throw error;
  }

  return (
    <>
      <PageHeader title="المدونة" meta={`${items.length} مقال على متجرك.`} />
      {items.length === 0 ? (
        <EmptyState>مفيش مقالات لسه.</EmptyState>
      ) : (
        <div className={tableWrap}>
          <table className="w-full text-sm">
            <thead className={tableHead}>
              <tr>
                <th className={th}>العنوان</th>
                <th className={th}>الكاتب</th>
                <th className={th}>التعليقات</th>
                <th className={th}>الحالة</th>
                <th className={th}>التاريخ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {items.map((row) => (
                <tr key={row.id}>
                  <td className={td} data-label="العنوان">{row.title}</td>
                  <td className={td} data-label="الكاتب">{row.author || "—"}</td>
                  <td className={td} data-label="التعليقات" dir="ltr">{row.comments}</td>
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
