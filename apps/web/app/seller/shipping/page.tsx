import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { sellerShippingRequest } from "@/lib/api/vendor";
import { getVendorProfile, vendorToken } from "@/lib/vendor-session";
import { EmptyState, PageHeader, tableHead, tableWrap, td, th } from "../../admin/ui";

export const metadata: Metadata = { title: "اسعار الشحن" };
export const instant = false;

function money(value: number) {
  return `${value.toFixed(3)} ر.ع.`;
}

/** The shop's own shipping rates, by zone and weight band. */
export default async function SellerShippingPage() {
  const profile = await getVendorProfile();
  if (!profile) redirect("/seller/login");
  const token = await vendorToken();
  if (!token) redirect("/seller/login");

  let items: Awaited<ReturnType<typeof sellerShippingRequest>>["items"] = [];
  try {
    items = (await sellerShippingRequest(token)).items;
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) redirect("/seller/login");
    throw error;
  }

  return (
    <>
      <PageHeader title="اسعار الشحن" meta={`${items.length} سعر شحن مسجل على متجرك.`} />
      {items.length === 0 ? (
        <EmptyState>مفيش اسعار شحن مسجلة.</EmptyState>
      ) : (
        <div className={tableWrap}>
          <table className="w-full text-sm">
            <thead className={tableHead}>
              <tr>
                <th className={th}>بلد الشحن</th>
                <th className={th}>الرمز من</th>
                <th className={th}>الرمز إلى</th>
                <th className={th}>الوزن من</th>
                <th className={th}>الوزن إلى</th>
                <th className={th}>السعر</th>
                <th className={th}>اليوم الأقصى</th>
                <th className={th}>الإجراء</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {items.map((row) => (
                <tr key={row.id}>
                  <td className={td} data-label="بلد الشحن">{row.country}</td>
                  <td className={td} data-label="الرمز من" dir="ltr">{row.zipFrom || "—"}</td>
                  <td className={td} data-label="الرمز إلى" dir="ltr">{row.zipTo || "—"}</td>
                  <td className={td} data-label="الوزن من" dir="ltr">{row.weightFrom}</td>
                  <td className={td} data-label="الوزن إلى" dir="ltr">{row.weightTo}</td>
                  <td className={td} data-label="السعر" dir="ltr">{money(row.price)}</td>
                  <td className={td} data-label="اليوم الأقصى" dir="ltr">{row.maxDays}</td>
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
