import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { sellerOptionsRequest } from "@/lib/api/vendor";
import { getVendorProfile, vendorToken } from "@/lib/vendor-session";
import { EmptyState, PageHeader, tableHead, tableWrap, td, th } from "../../admin/ui";

export const metadata: Metadata = { title: "خيارات المنتج" };
export const instant = false;

/** The product options this shop owns. */
export default async function SellerOptionsPage() {
  const profile = await getVendorProfile();
  if (!profile) redirect("/seller/login");
  const token = await vendorToken();
  if (!token) redirect("/seller/login");

  let items: Awaited<ReturnType<typeof sellerOptionsRequest>>["items"] = [];
  try {
    items = (await sellerOptionsRequest(token)).items;
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) redirect("/seller/login");
    throw error;
  }

  return (
    <>
      <PageHeader title="خيارات المنتج" meta={`${items.length} خيار مسجل على متجرك.`} />
      {items.length === 0 ? (
        <EmptyState>مفيش خيارات لسه.</EmptyState>
      ) : (
        <div className={tableWrap}>
          <table className="w-full text-sm">
            <thead className={tableHead}>
              <tr>
                <th className={th}>اسم الخيار</th>
                <th className={th}>ترتيب الفرز</th>
                <th className={th}>إجراء</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {items.map((row) => (
                <tr key={row.id}>
                  <td className={td} data-label="اسم الخيار">{row.name}</td>
                  <td className={td} data-label="ترتيب الفرز" dir="ltr">{row.sortOrder}</td>
                  <td className={td} data-label="إجراء">
                    <span className="text-xs text-muted" dir="ltr">#{row.id}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
