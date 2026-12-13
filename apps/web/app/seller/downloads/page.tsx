import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { sellerDownloadsRequest } from "@/lib/api/vendor";
import { getVendorProfile, vendorToken } from "@/lib/vendor-session";
import { EmptyState, PageHeader, tableHead, tableWrap, td, th } from "../../admin/ui";

export const metadata: Metadata = { title: "إدارة التنزيلات" };
export const instant = false;

/** The downloadable files this shop owns. */
export default async function SellerDownloadsPage() {
  const profile = await getVendorProfile();
  if (!profile) redirect("/seller/login");
  const token = await vendorToken();
  if (!token) redirect("/seller/login");

  let items: Awaited<ReturnType<typeof sellerDownloadsRequest>>["items"] = [];
  try {
    items = (await sellerDownloadsRequest(token)).items;
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) redirect("/seller/login");
    throw error;
  }

  return (
    <>
      <PageHeader title="إدارة التنزيلات" meta={`${items.length} ملف على متجرك.`} />
      {items.length === 0 ? (
        <EmptyState>مفيش ملفات لسه.</EmptyState>
      ) : (
        <div className={tableWrap}>
          <table className="w-full text-sm">
            <thead className={tableHead}>
              <tr>
                <th className={th}>الاسم</th>
                <th className={th}>الملف</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {items.map((row) => (
                <tr key={row.id}>
                  <td className={td} data-label="الاسم">{row.name}</td>
                  <td className={td} data-label="الملف" dir="ltr">{row.extra || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
