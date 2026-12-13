import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { sellerPlanInvoicesRequest } from "@/lib/api/vendor";
import { getVendorProfile, vendorToken } from "@/lib/vendor-session";
import { EmptyState, PageHeader, tableHead, tableWrap, td, th } from "../../admin/ui";

export const metadata: Metadata = { title: "فاتورة الاشتراك" };
export const instant = false;

function money(value: number) {
  return `${value.toFixed(3)} ر.ع.`;
}

function day(iso: string) {
  const value = new Date(iso);
  return Number.isNaN(value.getTime()) ? "—" : value.toISOString().slice(0, 10);
}

/** The subscription invoices the store has issued to this shop. */
export default async function SellerPlanInvoicesPage() {
  const profile = await getVendorProfile();
  if (!profile) redirect("/seller/login");
  const token = await vendorToken();
  if (!token) redirect("/seller/login");

  let items: Awaited<ReturnType<typeof sellerPlanInvoicesRequest>>["items"] = [];
  try {
    items = (await sellerPlanInvoicesRequest(token)).items;
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) redirect("/seller/login");
    throw error;
  }

  return (
    <>
      <PageHeader title="فاتورة الاشتراك" meta={`${items.length} فاتورة اشتراك.`} />
      {items.length === 0 ? (
        <EmptyState>مفيش فواتير اشتراك لسه.</EmptyState>
      ) : (
        <div className={tableWrap}>
          <table className="w-full text-sm">
            <thead className={tableHead}>
              <tr>
                <th className={th}>رقم الفاتورة</th>
                <th className={th}>الخطة</th>
                <th className={th}>طريقة الدفع</th>
                <th className={th}>الإجمالي</th>
                <th className={th}>الحالة</th>
                <th className={th}>التاريخ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {items.map((row) => (
                <tr key={row.invoiceId}>
                  <td className={td} data-label="رقم الفاتورة" dir="ltr">{row.invoiceId}</td>
                  <td className={td} data-label="الخطة">{row.plan}</td>
                  <td className={td} data-label="طريقة الدفع">{row.paymentMode || "—"}</td>
                  <td className={td} data-label="الإجمالي" dir="ltr">{money(row.total)}</td>
                  <td className={td} data-label="الحالة">{row.status}</td>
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
