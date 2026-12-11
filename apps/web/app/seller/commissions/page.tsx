import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { sellerCommissionsRequest } from "@/lib/api/vendor";
import { getVendorProfile, vendorToken } from "@/lib/vendor-session";
import { EmptyState, PageHeader, btnSecondary, tableHead, tableWrap, td, th, trHover } from "../../admin/ui";

export const metadata: Metadata = { title: "عمولتي" };
export const instant = false;

type Props = { searchParams: Promise<{ page?: string }> };

function money(value: number) {
  return `${value.toFixed(3)} ر.ع.`;
}

/** What the store kept from this shop's sales, row by row, as the data says. */
export default async function SellerCommissionsPage({ searchParams }: Props) {
  const profile = await getVendorProfile();
  if (!profile) redirect("/seller/login");
  const token = await vendorToken();
  if (!token) redirect("/seller/login");

  const { page } = await searchParams;
  const current = Math.max(1, Number(page ?? "1") || 1);

  let data: Awaited<ReturnType<typeof sellerCommissionsRequest>> | null = null;
  let failed = false;
  try {
    data = await sellerCommissionsRequest(token, { page: current });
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

      {failed ? (
        <EmptyState>تعذّر قراءة العمولة الآن. جرّب تحديث الصفحة.</EmptyState>
      ) : rows.length === 0 ? (
        <EmptyState>مفيش عمولة مسجلة على مبيعاتك لسه.</EmptyState>
      ) : (
        <div className={tableWrap}>
          <table className="w-full text-sm">
            <thead className={tableHead}>
              <tr>
                <th className={th}>الأوردر</th>
                <th className={th}>المنتج</th>
                <th className={th}>النسبة</th>
                <th className={th}>العمولة</th>
                <th className={th}>الحالة</th>
                <th className={th}>التاريخ</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className={trHover}>
                  <td className={td}>#{row.orderId}</td>
                  <td className={td}>
                    <Link href={`/product/${row.productId}`} className="text-brand-800 hover:underline">
                      {row.productName || `منتج #${row.productId}`}
                    </Link>
                  </td>
                  <td className={td}>{row.percent > 0 ? `${row.percent}%` : row.fixed > 0 ? money(row.fixed) : "—"}</td>
                  <td className={td}>{money(row.commission)}</td>
                  <td className={td}>{row.status || "—"}</td>
                  <td className={td}>{row.createdAt.slice(0, 10)}</td>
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
