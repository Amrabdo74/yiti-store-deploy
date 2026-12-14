import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { sellerCommissionInvoicesRequest } from "@/lib/api/vendor";
import { getVendorProfile, vendorToken } from "@/lib/vendor-session";
import { EmptyState, PageHeader, btnPrimary, btnSecondary, input, tableHead, tableWrap, td, th, trHover } from "../../admin/ui";

export const metadata: Metadata = { title: "فواتير العمولات" };
export const instant = false;

type Props = { searchParams: Promise<{ from?: string; to?: string }> };

const isoDay = (date: Date) => date.toISOString().slice(0, 10);

/** فواتير العمولات, with the old seller screen's three columns and its two dates. */
export default async function SellerCommissionInvoicesPage({ searchParams }: Props) {
  const profile = await getVendorProfile();
  if (!profile) redirect("/seller/login");
  const token = await vendorToken();
  if (!token) redirect("/seller/login");

  const filters = await searchParams;
  const today = new Date();
  const from = filters.from ?? isoDay(new Date(today.getTime() - 30 * 24 * 60 * 60 * 1000));
  const to = filters.to ?? isoDay(today);

  let items: Awaited<ReturnType<typeof sellerCommissionInvoicesRequest>>["items"] = [];
  let failed = false;
  try {
    items = (await sellerCommissionInvoicesRequest(token, { from, to })).items;
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) redirect("/seller/login");
    failed = true;
  }

  return (
    <div className="space-y-4">
      <PageHeader title="فواتير العمولات" meta={`${items.length} فاتورة`} />

      <form className="flex flex-wrap items-end gap-2" action="/seller/commission-invoices">
        <label className="block">
          <span className="mb-1 block text-xs text-muted">التاريخ من</span>
          <input name="from" type="date" defaultValue={from} dir="ltr" className={input} />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs text-muted">التاريخ الى</span>
          <input name="to" type="date" defaultValue={to} dir="ltr" className={input} />
        </label>
        <button type="submit" className={btnPrimary}>
          فلتر
        </button>
        <Link href="/seller/commissions" className={btnSecondary}>
          العمولات
        </Link>
      </form>

      {failed ? (
        <EmptyState>تعذّر قراءة الفواتير الآن. جرّب تحديث الصفحة.</EmptyState>
      ) : items.length === 0 ? (
        <EmptyState>لس لديك أي فاتورة عمولة!</EmptyState>
      ) : (
        <div className={tableWrap}>
          <table className="w-full text-sm">
            <thead className={tableHead}>
              <tr>
                <th className={th}>رقم تعريف الفاتورة</th>
                <th className={th}>تاريخ الإنشاء</th>
                <th className={th}>عمل</th>
              </tr>
            </thead>
            <tbody>
              {items.map((invoice) => (
                <tr key={invoice.id} className={trHover}>
                  <td className={`${td} tabular-nums`} dir="ltr">
                    {invoice.id}
                  </td>
                  <td className={`${td} tabular-nums`} dir="ltr">
                    {invoice.createdAt ? invoice.createdAt.slice(0, 10) : "—"}
                  </td>
                  <td className={td}>
                    <Link href={`/seller/commission-invoices/${invoice.id}`} className={btnSecondary}>
                      عرض
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
