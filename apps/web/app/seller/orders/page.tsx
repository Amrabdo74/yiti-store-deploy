import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { sellerOrdersRequest } from "@/lib/api/vendor";
import { getVendorProfile, vendorToken } from "@/lib/vendor-session";
import { EmptyState, PageHeader, btnSecondary, tableHead, tableWrap, td, th, trHover } from "../../admin/ui";

export const metadata: Metadata = { title: "أوردراتي" };
export const instant = false;

type Props = { searchParams: Promise<{ page?: string }> };

function money(value: number) {
  return `${value.toFixed(3)} ر.ع.`;
}

function when(iso: string) {
  const value = new Date(iso);
  if (Number.isNaN(value.getTime())) return "—";
  return `${value.toISOString().slice(0, 10)} ${value.toISOString().slice(11, 16)}`;
}

/** The seller's own lines of the store's orders, newest first. */
export default async function SellerOrdersPage({ searchParams }: Props) {
  const profile = await getVendorProfile();
  if (!profile) redirect("/seller/login");
  const token = await vendorToken();
  if (!token) redirect("/seller/login");

  const { page } = await searchParams;
  const current = Math.max(1, Number(page ?? "1") || 1);

  let data: Awaited<ReturnType<typeof sellerOrdersRequest>> | null = null;
  let failed = false;
  try {
    data = await sellerOrdersRequest(token, { page: current });
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) redirect("/seller/login");
    failed = true;
  }

  const pages = data ? Math.max(1, Math.ceil(data.total / 25)) : 1;
  const rows = data?.items ?? [];

  return (
    <div className="space-y-4">
      <PageHeader
        title="أوردراتي"
        meta={data ? `${data.total.toLocaleString("en-OM")} سطر أوردر` : undefined}
        action={<Link href="/seller" className={btnSecondary}>متجري</Link>}
      />

      {failed ? (
        <EmptyState>تعذّر قراءة الأوردرات الآن. جرّب تحديث الصفحة.</EmptyState>
      ) : rows.length === 0 ? (
        <EmptyState>مفيش أوردرات على منتجاتك لسه.</EmptyState>
      ) : (
        <div className={tableWrap}>
          <table className="w-full text-sm">
            <thead className={tableHead}>
              <tr>
                <th className={th}>معرف الطلب</th>
                <th className={th}>العميل</th>
                <th className={th}>الحالة</th>
                <th className={th}>حالة المسؤول</th>
                <th className={th}>العمولات</th>
                <th className={th}>مجموع</th>
                <th className={th}>تاريخ الإضافة</th>
                <th className={th}>تاريخ التعديل</th>
                <th className={th}>الإجراء</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.vendorOrderId} className={trHover}>
                  <td className={td} dir="ltr">#{row.orderId}</td>
                  <td className={td}>{row.customer || "—"}</td>
                  <td className={td}>{row.statusName || "—"}</td>
                  <td className={td}>{row.adminStatus}</td>
                  <td className={td}>{money(row.commission)}</td>
                  <td className={td}>{money(row.total)}</td>
                  <td className={td} dir="ltr">{when(row.createdAt)}</td>
                  <td className={td} dir="ltr">{when(row.updatedAt)}</td>
                  <td className={td}>
                    <Link href={`/seller/orders/${row.orderId}`} className="text-brand-800 hover:underline">
                      عرض
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {pages > 1 ? (
        <div className="flex items-center justify-between text-sm">
          {current > 1 ? (
            <Link href={`/seller/orders?page=${current - 1}`} className={btnSecondary}>السابق</Link>
          ) : (
            <span />
          )}
          <span className="text-xs text-muted">صفحة {current} من {pages}</span>
          {current < pages ? (
            <Link href={`/seller/orders?page=${current + 1}`} className={btnSecondary}>التالي</Link>
          ) : (
            <span />
          )}
        </div>
      ) : null}
    </div>
  );
}
