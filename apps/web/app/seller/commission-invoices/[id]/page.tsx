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
          <div className="flex gap-2">
            <a href={`/seller/commission-invoices/${data.invoice.id}/print`} target="_blank" rel="noreferrer" className={btnSecondary}>
              طباعة
            </a>
            <Link href="/seller/commission-invoices" className={btnSecondary}>
              رجوع للفواتير
            </Link>
          </div>
        }
      />
      {/* The old invoice prints the store's block against the seller's, then the lines and totals. */}
      <div className="grid gap-4 sm:grid-cols-2">
        <section className="rounded-[var(--radius-card)] border border-line bg-surface p-4 text-sm">
          <h2 className="mb-2 font-semibold text-ink">{data.store?.name || "المتجر"}</h2>
          {data.store?.owner ? <p className="text-ink-soft">{data.store.owner}</p> : null}
          {data.store?.address ? <p className="text-ink-soft">{data.store.address}</p> : null}
          {data.store?.phone ? (
            <p className="text-ink-soft" dir="ltr">
              {data.store.phone}
            </p>
          ) : null}
          {data.store?.email ? (
            <p className="text-ink-soft" dir="ltr">
              {data.store.email}
            </p>
          ) : null}
        </section>
        <section className="rounded-[var(--radius-card)] border border-line bg-surface p-4 text-sm">
          <h2 className="mb-2 font-semibold text-ink">{data.seller?.name || "البائع"}</h2>
          {data.seller?.company ? <p className="text-ink-soft">{data.seller.company}</p> : null}
          {data.seller?.address ? <p className="text-ink-soft">{data.seller.address}</p> : null}
          <p className="text-ink-soft">
            {[data.seller?.city, data.seller?.zone, data.seller?.country, data.seller?.postcode]
              .filter((value) => value)
              .join("، ")}
          </p>
          {data.seller?.phone ? (
            <p className="text-ink-soft" dir="ltr">
              {data.seller.phone}
            </p>
          ) : null}
          {data.seller?.email ? (
            <p className="text-ink-soft" dir="ltr">
              {data.seller.email}
            </p>
          ) : null}
        </section>
      </div>

      {data.lines.length === 0 ? (
        <EmptyState>الفاتورة مفيهاش سطور.</EmptyState>
      ) : (
        <div className={tableWrap}>
          <table className="w-full text-sm">
            <thead className={tableHead}>
              <tr>
                <th className={th}>معرف الطلب</th>
                <th className={th}>المنتج</th>
                <th className={th}>الكمية</th>
                <th className={th}>سعر المنتج</th>
                <th className={th}>العمولة</th>
              </tr>
            </thead>
            <tbody>
              {data.lines.map((line, index) => (
                <tr key={`${line.orderId}-${index}`} className={trHover}>
                  <td className={`${td} tabular-nums`} dir="ltr">
                    {line.orderId}
                  </td>
                  <td className={td}>{line.product}</td>
                  <td className={`${td} tabular-nums`}>{line.quantity}</td>
                  <td className={`${td} tabular-nums`}>{money(line.price)}</td>
                  <td className={`${td} tabular-nums`}>{money(line.commission)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td className={`${td} font-semibold`} colSpan={4}>
                  إجمالي العمولة
                </td>
                <td className={`${td} font-semibold tabular-nums`}>{money(data.invoice.totalCommission)}</td>
              </tr>
              <tr>
                <td className={`${td} font-semibold`} colSpan={4}>
                  الصافي المستحق
                </td>
                <td className={`${td} font-semibold tabular-nums`}>{money(data.invoice.totalPayAmount)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </div>
  );
}
