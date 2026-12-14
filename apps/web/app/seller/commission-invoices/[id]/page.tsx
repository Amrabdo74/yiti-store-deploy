import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { sellerCommissionInvoiceRequest } from "@/lib/api/vendor";
import { getVendorProfile, vendorToken } from "@/lib/vendor-session";
import { EmptyState, PageHeader, btnSecondary, tableHead, tableWrap, td, th, trHover } from "../../../admin/ui";

export const metadata: Metadata = { title: "فاتورة عمولة" };
export const instant = false;

type Props = { params: Promise<{ id: string }> };

const money = (value: number) => `${value.toFixed(3)} ر.ع.`;

/** One commission invoice, with the sales it was cut from. */
export default async function SellerCommissionInvoicePage({ params }: Props) {
  const profile = await getVendorProfile();
  if (!profile) redirect("/seller/login");
  const token = await vendorToken();
  if (!token) redirect("/seller/login");
  const { id } = await params;

  let data: Awaited<ReturnType<typeof sellerCommissionInvoiceRequest>> | null = null;
  try {
    data = await sellerCommissionInvoiceRequest(token, id);
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) redirect("/seller/login");
  }

  if (!data) {
    return (
      <div className="space-y-4">
        <PageHeader title="فاتورة عمولة" />
        <EmptyState>الفاتورة مش موجودة على متجرك.</EmptyState>
        <Link href="/seller/commission-invoices" className={btnSecondary}>
          رجوع للفواتير
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title={`فاتورة عمولة ${data.invoice.id}`}
        meta={`${data.invoice.createdAt ? data.invoice.createdAt.slice(0, 10) : "—"} · عمولة ${money(data.invoice.totalCommission)} · صافي ${money(data.invoice.totalPayAmount)}`}
        action={
          <Link href="/seller/commission-invoices" className={btnSecondary}>
            رجوع للفواتير
          </Link>
        }
      />
      {data.lines.length === 0 ? (
        <EmptyState>الفاتورة مفيهاش سطور.</EmptyState>
      ) : (
        <div className={tableWrap}>
          <table className="w-full text-sm">
            <thead className={tableHead}>
              <tr>
                <th className={th}>معرف الطلب</th>
                <th className={th}>المنتج</th>
                <th className={th}>العمولات</th>
              </tr>
            </thead>
            <tbody>
              {data.lines.map((line, index) => (
                <tr key={`${line.orderId}-${index}`} className={trHover}>
                  <td className={`${td} tabular-nums`} dir="ltr">
                    {line.orderId}
                  </td>
                  <td className={td}>{line.product}</td>
                  <td className={`${td} tabular-nums`}>{money(line.commission)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
