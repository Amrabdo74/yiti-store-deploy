import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { sellerAttributesRequest } from "@/lib/api/vendor";
import { getVendorProfile, vendorToken } from "@/lib/vendor-session";
import { EmptyState, PageHeader, tableHead, tableWrap, td, th } from "../../admin/ui";

export const metadata: Metadata = { title: "صفات المنتج" };
export const instant = false;

/** The product attributes this shop owns. */
export default async function SellerAttributesPage() {
  const profile = await getVendorProfile();
  if (!profile) redirect("/seller/login");
  const token = await vendorToken();
  if (!token) redirect("/seller/login");

  let items: Awaited<ReturnType<typeof sellerAttributesRequest>>["items"] = [];
  try {
    items = (await sellerAttributesRequest(token)).items;
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) redirect("/seller/login");
    throw error;
  }

  return (
    <>
      <PageHeader title="صفات المنتج" meta={`${items.length} صفة مسجلة على متجرك.`} />
      {items.length === 0 ? (
        <EmptyState>مفيش صفات لسه.</EmptyState>
      ) : (
        <div className={tableWrap}>
          <table className="w-full text-sm">
            <thead className={tableHead}>
              <tr>
                <th className={th}>اسم السمة</th>
                <th className={th}>مجموعة السمات</th>
                <th className={th}>ترتيب الفرز</th>
                <th className={th}>الإجراء</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {items.map((row) => (
                <tr key={row.id}>
                  <td className={td} data-label="اسم السمة">{row.name}</td>
                  <td className={td} data-label="مجموعة السمات">{row.group || "—"}</td>
                  <td className={td} data-label="ترتيب الفرز" dir="ltr">{row.sortOrder}</td>
                  <td className={td} data-label="الإجراء">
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
