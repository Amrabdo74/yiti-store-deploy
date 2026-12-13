import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { sellerAttributeGroupsRequest } from "@/lib/api/vendor";
import { getVendorProfile, vendorToken } from "@/lib/vendor-session";
import { EmptyState, PageHeader, tableHead, tableWrap, td, th } from "../../admin/ui";

export const metadata: Metadata = { title: "أنواع مواصفات" };
export const instant = false;

/** The attribute groups this shop owns. */
export default async function SellerAttributeGroupsPage() {
  const profile = await getVendorProfile();
  if (!profile) redirect("/seller/login");
  const token = await vendorToken();
  if (!token) redirect("/seller/login");

  let items: Awaited<ReturnType<typeof sellerAttributeGroupsRequest>>["items"] = [];
  try {
    items = (await sellerAttributeGroupsRequest(token)).items;
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) redirect("/seller/login");
    throw error;
  }

  return (
    <>
      <PageHeader title="أنواع مواصفات" meta={`${items.length} نوع مسجل على متجرك.`} />
      {items.length === 0 ? (
        <EmptyState>مفيش أنواع مواصفات لسه.</EmptyState>
      ) : (
        <div className={tableWrap}>
          <table className="w-full text-sm">
            <thead className={tableHead}>
              <tr>
                <th className={th}>النوع</th>
                <th className={th}>المعرّف</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {items.map((row) => (
                <tr key={row.id}>
                  <td className={td} data-label="النوع">{row.name}</td>
                  <td className={td} data-label="المعرّف" dir="ltr">{row.id}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
