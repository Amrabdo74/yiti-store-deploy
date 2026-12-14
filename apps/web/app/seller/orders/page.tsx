import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { sellerOrdersRequest } from "@/lib/api/vendor";
import { getVendorProfile, vendorToken } from "@/lib/vendor-session";
import { EmptyState, PageHeader, btnPrimary, btnSecondary, input, tableHead, tableWrap, td, th, trHover } from "../../admin/ui";

export const metadata: Metadata = { title: "أوردراتي" };
export const instant = false;

type Props = {
  searchParams: Promise<{ page?: string; status?: string; adminStatus?: string; from?: string; to?: string }>;
};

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

  const { page, status, adminStatus, from, to } = await searchParams;
  const current = Math.max(1, Number(page ?? "1") || 1);
  const statusId = Number(status ?? "") || undefined;
  const adminStatusId = Number(adminStatus ?? "") || undefined;

  let data: Awaited<ReturnType<typeof sellerOrdersRequest>> | null = null;
  let failed = false;
  try {
    data = await sellerOrdersRequest(token, {
      page: current,
      status: statusId,
      adminStatus: adminStatusId,
      from: from || undefined,
      to: to || undefined,
    });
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

      {/* The old screen's filter bar: the seller's status, the store's status, and a date window. */}
      <form method="get" action="/seller/orders" className="flex flex-wrap items-end gap-3 rounded-lg border border-line p-3">
        <label className="space-y-1 text-sm">
          <span className="block text-xs text-muted">حالة الطلب</span>
          <select name="status" defaultValue={status ?? ""} className={input}>
            <option value="">الكل</option>
            {(data?.statuses ?? []).map((entry) => (
              <option key={entry.id} value={entry.id}>
                {entry.name}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1 text-sm">
          <span className="block text-xs text-muted">حالة المسؤول</span>
          <select name="adminStatus" defaultValue={adminStatus ?? ""} className={input}>
            <option value="">الكل</option>
            {(data?.statuses ?? []).map((entry) => (
              <option key={entry.id} value={entry.id}>
                {entry.name}
              </option>
            ))}
          </select>
        </label>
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

      {/* The old screen's three figures above the table. */}
      {data ? (
        <div className="grid gap-3 sm:grid-cols-3">
          {[
            { label: "مجموع البيع", value: data.totals.sale },
            { label: "مجموع العمولات", value: data.totals.commission },
            { label: "مجموع المبلغ المستلم", value: data.totals.pay },
          ].map((figure) => (
            <div key={figure.label} className="rounded-lg border border-line px-4 py-3">
              <div className="text-xs text-muted">{figure.label}</div>
              <div className="mt-1 text-lg font-semibold text-ink">{money(figure.value)}</div>
            </div>
          ))}
        </div>
      ) : null}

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
                <tr key={row.vendorOrderId} className={row.seen ? "bg-brand-50" : trHover}>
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
