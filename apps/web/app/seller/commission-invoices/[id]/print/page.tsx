import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { sellerCommissionInvoiceRequest } from "@/lib/api/vendor";
import { getVendorProfile, vendorToken } from "@/lib/vendor-session";

export const metadata: Metadata = { title: "فاتورة عمولة - طباعة" };
export const instant = false;

const money = (value: number) => `${value.toFixed(3)} ر.ع.`;

/**
 * The print-only copy of a commission invoice, which is what the old screen's «طباعة» link opens
 * in a new tab: the store's logo and block, the seller's block, the lines and the totals, and
 * nothing else — no sidebar, no buttons, so the browser's print dialog gets the page alone.
 */
export default async function CommissionInvoicePrintPage({ params }: { params: Promise<{ id: string }> }) {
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
  if (!data) redirect("/seller/commission-invoices");

  return (
    <div className="mx-auto w-full max-w-3xl bg-white p-6 text-sm text-black print:p-0">
      <div className="flex items-start justify-between gap-4 border-b border-neutral-300 pb-4">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/yiti-logo.png" alt="يتي | Yiti" className="h-12 w-auto" />
        <div className="text-start">
          <p className="font-semibold">{data.seller?.name || "البائع"}</p>
          {data.seller?.company ? <p>{data.seller.company}</p> : null}
          {data.seller?.address ? <p>{data.seller.address}</p> : null}
          <p>
            {[data.seller?.city, data.seller?.zone, data.seller?.country, data.seller?.postcode]
              .filter((value) => value)
              .join("، ")}
          </p>
          {data.seller?.phone ? <p dir="ltr">{data.seller.phone}</p> : null}
          {data.seller?.email ? <p dir="ltr">{data.seller.email}</p> : null}
        </div>
      </div>

      <div className="mt-4 flex items-start justify-between gap-4">
        <div>
          <p className="font-semibold">{data.store?.name || "المتجر"}</p>
          {data.store?.owner ? <p>{data.store.owner}</p> : null}
          {data.store?.address ? <p>{data.store.address}</p> : null}
          {data.store?.phone ? <p dir="ltr">{data.store.phone}</p> : null}
          {data.store?.email ? <p dir="ltr">{data.store.email}</p> : null}
        </div>
        <div className="text-end">
          <p className="font-semibold">فاتورة عمولة</p>
          <p>رقم الفاتورة: {data.invoice.id}</p>
          <p>التاريخ: {data.invoice.createdAt ? data.invoice.createdAt.slice(0, 10) : "—"}</p>
        </div>
      </div>

      <table className="mt-6 w-full border-collapse text-xs">
        <thead>
          <tr className="bg-neutral-200">
            <th className="border border-neutral-400 px-2 py-1">معرف الطلب</th>
            <th className="border border-neutral-400 px-2 py-1">المنتج</th>
            <th className="border border-neutral-400 px-2 py-1">الكمية</th>
            <th className="border border-neutral-400 px-2 py-1">سعر المنتج</th>
            <th className="border border-neutral-400 px-2 py-1">العمولة</th>
          </tr>
        </thead>
        <tbody>
          {data.lines.map((line, index) => (
            <tr key={`${line.orderId}-${index}`}>
              <td className="border border-neutral-400 px-2 py-1" dir="ltr">
                {line.orderId}
              </td>
              <td className="border border-neutral-400 px-2 py-1">{line.product}</td>
              <td className="border border-neutral-400 px-2 py-1">{line.quantity}</td>
              <td className="border border-neutral-400 px-2 py-1">{money(line.price)}</td>
              <td className="border border-neutral-400 px-2 py-1">{money(line.commission)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <td className="border border-neutral-400 px-2 py-1 font-semibold" colSpan={4}>
              إجمالي العمولة
            </td>
            <td className="border border-neutral-400 px-2 py-1 font-semibold">{money(data.invoice.totalCommission)}</td>
          </tr>
          <tr>
            <td className="border border-neutral-400 px-2 py-1 font-semibold" colSpan={4}>
              الصافي المستحق
            </td>
            <td className="border border-neutral-400 px-2 py-1 font-semibold">{money(data.invoice.totalPayAmount)}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
