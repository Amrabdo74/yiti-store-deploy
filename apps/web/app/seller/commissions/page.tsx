import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { sellerCommissionsRequest } from "@/lib/api/vendor";
import { getVendorProfile, vendorToken } from "@/lib/vendor-session";
import { EmptyState, PageHeader, btnPrimary, btnSecondary, input, tableHead, tableWrap, td, th, trHover } from "../../admin/ui";

export const metadata: Metadata = { title: "عمولتي" };
export const instant = false;

type Props = { searchParams: Promise<{ page?: string; from?: string; to?: string }> };

function money(value: number) {
  return `${value.toFixed(3)} ر.ع.`;
}

/** What the store kept from this shop's sales, row by row, as the data says. */
export default async function SellerCommissionsPage({ searchParams }: Props) {
  const profile = await getVendorProfile();
  if (!profile) redirect("/seller/login");
  const token = await vendorToken();
  if (!token) redirect("/seller/login");

  const { page, from, to } = await searchParams;
  const current = Math.max(1, Number(page ?? "1") || 1);

  let data: Awaited<ReturnType<typeof sellerCommissionsRequest>> | null = null;
  let failed = false;
  try {
    data = await sellerCommissionsRequest(token, {
      from: from || undefined,
      to: to || undefined, page: current });
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) redirect("/seller/login");
    failed = true;
  }

  const pages = data ? Math.max(1, Math.ceil(data.total / 25)) : 1;
  const rows = data?.items ?? [];

  return (
    <div className="space-y-4">
      <PageHeader
        title="عمولتي"
        meta={data ? `إجمالي العمولة ${money(data.totalCommission)} على ${data.total.toLocaleString("en-OM")} سطر` : undefined}
        action={<Link href="/seller" className={btnSecondary}>متجري</Link>}
      />

      {/* The old screen's date window (commission_list.twig, filter_date_from / to). */}
      <form method="get" action="/seller/commissions" className="flex flex-wrap items-end gap-3 rounded-lg border border-line p-3">
        <label className="space-y-1 text-sm">
          <span className="block text-xs text-muted">من تاريخ</span>
          <input type="date" name="from" defaultValue={from ?? ""} className={input} dir="ltr" />
        </label>
        <label className="space-y-1 text-sm">
          <span className="block text-xs text-muted">إلى تاريخ</span>
          <input type="date" name="to" defaultValue={to ?? ""} className={input} dir="ltr" />
        </label>
        <button type="submit" className={btnPrimary}>
          فلترة
        </button>
      </form>

      {failed ? (
        <EmptyState>تعذّر قراءة العمولة الآن. جرّب تحديث الصفحة.</EmptyState>
      ) : rows.length === 0 ? (
        <EmptyState>مفيش عمولة مسجلة على مبيعاتك لسه.</EmptyState>
      ) : (
        <div className={tableWrap}>
          <table className="w-full text-sm">
            <thead className={tableHead}>
              <tr>
                <th className={th}>رقم التعريف الخاص بالطلب</th>
                <th className={th}>اسم المنتج</th>
                <th className={th}>سعر المنتج</th>
                <th className={th}>العمولات</th>
                <th className={th}>تاريخ الإنشاء</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className={trHover}>
                  <td className={td} dir="ltr">#{row.orderId}</td>
                  <td className={td}>
                    <Link href={`/product/${row.productId}`} className="text-brand-800 hover:underline">
                      {row.productName || `منتج #${row.productId}`}
                    </Link>
                  </td>
                  <td className={td}>{money(row.productPrice)}</td>
                  <td className={td}>{money(row.commission)}</td>
                  <td className={td} dir="ltr">{row.createdAt.slice(0, 10)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {pages > 1 ? (
        <div className="flex items-center justify-between text-sm">
          {current > 1 ? (
            <Link href={`/seller/commissions?page=${current - 1}`} className={btnSecondary}>السابق</Link>
          ) : (
            <span />
          )}
          <span className="text-xs text-muted">صفحة {current} من {pages}</span>
          {current < pages ? (
            <Link href={`/seller/commissions?page=${current + 1}`} className={btnSecondary}>التالي</Link>
          ) : (
            <span />
          )}
        </div>
      ) : null}
    </div>
  );
}
