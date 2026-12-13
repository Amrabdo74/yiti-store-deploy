import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { sellerEnquiriesRequest } from "@/lib/api/vendor";
import { getVendorProfile, vendorToken } from "@/lib/vendor-session";
import { EmptyState, PageHeader, tableHead, tableWrap, td, th } from "../../admin/ui";

export const metadata: Metadata = { title: "استفسارات العملاء" };
export const instant = false;

function when(iso: string) {
  const value = new Date(iso);
  return Number.isNaN(value.getTime()) ? "—" : `${value.toISOString().slice(0, 10)} ${value.toISOString().slice(11, 16)}`;
}

/** What customers asked this shop, newest first. */
export default async function SellerEnquiriesPage() {
  const profile = await getVendorProfile();
  if (!profile) redirect("/seller/login");
  const token = await vendorToken();
  if (!token) redirect("/seller/login");

  let items: Awaited<ReturnType<typeof sellerEnquiriesRequest>>["items"] = [];
  try {
    items = (await sellerEnquiriesRequest(token)).items.filter((row) => row.fromCustomer);
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) redirect("/seller/login");
    throw error;
  }

  return (
    <>
      <PageHeader title="استفسارات العملاء" meta={`${items.length} رسالة من العملاء.`} />
      {items.length === 0 ? (
        <EmptyState>مفيش استفسارات لسه.</EmptyState>
      ) : (
        <div className={tableWrap}>
          <table className="w-full text-sm">
            <thead className={tableHead}>
              <tr>
                <th className={th}>العميل</th>
                <th className={th}>البريد</th>
                <th className={th}>الرسالة</th>
                <th className={th}>التاريخ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {items.map((row) => (
                <tr key={row.id}>
                  <td className={td} data-label="العميل">{row.name || "—"}</td>
                  <td className={td} data-label="البريد" dir="ltr">{row.email || "—"}</td>
                  <td className={td} data-label="الرسالة">{row.message}</td>
                  <td className={td} data-label="التاريخ" dir="ltr">{when(row.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
