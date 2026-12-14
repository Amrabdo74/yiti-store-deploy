import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { sellerReturnsRequest } from "@/lib/api/vendor";
import { getVendorProfile, vendorToken } from "@/lib/vendor-session";
import { EmptyState, PageHeader, StatusPill, btnSecondary, input, tableHead, tableWrap, td, th } from "../../admin/ui";

export const metadata: Metadata = { title: "منتجات مرجعة" };
export const instant = false;

type Props = {
  searchParams: Promise<{
    returnId?: string;
    orderId?: string;
    product?: string;
    statusId?: string;
    dateAdded?: string;
    dateModified?: string;
  }>;
};

function day(value: string) {
  if (!value) return "—";
  const parsed = new Date(value.replace(" ", "T"));
  return Number.isNaN(parsed.getTime()) ? "—" : parsed.toISOString().slice(0, 10);
}

/** The shop's returns, with the old seller screen's columns and filters in its order. */
export default async function SellerReturnsPage({ searchParams }: Props) {
  const profile = await getVendorProfile();
  if (!profile) redirect("/seller/login");
  const token = await vendorToken();
  if (!token) redirect("/seller/login");
  const filters = await searchParams;

  let items: Awaited<ReturnType<typeof sellerReturnsRequest>>["items"] = [];
  let statuses: Awaited<ReturnType<typeof sellerReturnsRequest>>["statuses"] = [];
  try {
    const result = await sellerReturnsRequest(token, filters);
    items = result.items;
    statuses = result.statuses;
  } catch (failure) {
    if (failure instanceof ApiError && failure.status === 401) redirect("/seller/login");
    throw failure;
  }

  return (
    <>
      <PageHeader title="إرجاع المنتج" meta={`${items.length} إرجاع على متجرك.`} />

      <form className="flex flex-wrap items-end gap-2" action="/seller/returns">
        <label className="block">
          <span className="mb-1 block text-xs text-muted">معرف الإرجاع</span>
          <input name="returnId" defaultValue={filters.returnId ?? ""} dir="ltr" className={`${input} w-28`} />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs text-muted">معرف الطلب</span>
          <input name="orderId" defaultValue={filters.orderId ?? ""} dir="ltr" className={`${input} w-28`} />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs text-muted">المنتج</span>
          <input name="product" defaultValue={filters.product ?? ""} className={`${input} w-44`} />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs text-muted">حالة الإرجاع</span>
          <select name="statusId" defaultValue={filters.statusId ?? ""} className={input}>
            <option value="">الكل</option>
            {statuses.map((status) => (
              <option key={status.id} value={status.id}>
                {status.name}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="mb-1 block text-xs text-muted">تاريخ الإضافة</span>
          <input name="dateAdded" type="date" defaultValue={filters.dateAdded ?? ""} dir="ltr" className={input} />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs text-muted">تاريخ التعديل</span>
          <input name="dateModified" type="date" defaultValue={filters.dateModified ?? ""} dir="ltr" className={input} />
        </label>
        <button type="submit" className={btnSecondary}>
          بحث محسن
        </button>
      </form>

      {items.length === 0 ? (
        <EmptyState>مفيش مرتجعات على متجرك.</EmptyState>
      ) : (
        <div className={tableWrap}>
          <table className="w-full text-sm">
            <thead className={tableHead}>
              <tr>
                <th className={th}>معرف الإرجاع</th>
                <th className={th}>معرف الطلب</th>
                <th className={th}>العميل</th>
                <th className={th}>المنتج</th>
                <th className={th}>نموذج</th>
                <th className={th}>الحالة</th>
                <th className={th}>تاريخ الإضافة</th>
                <th className={th}>تاريخ التعديل</th>
                <th className={th}>الإجراء</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {items.map((row) => (
                <tr key={row.returnId}>
                  <td className={td} data-label="معرف الإرجاع" dir="ltr">{row.returnId}</td>
                  <td className={td} data-label="معرف الطلب" dir="ltr">{row.orderId}</td>
                  <td className={td} data-label="العميل">{row.customer || "—"}</td>
                  <td className={td} data-label="المنتج">{row.product || "—"}</td>
                  <td className={td} data-label="نموذج" dir="ltr">{row.model || "—"}</td>
                  <td className={td} data-label="الحالة">
                    <StatusPill tone="warn">{row.statusName}</StatusPill>
                  </td>
                  <td className={td} data-label="تاريخ الإضافة" dir="ltr">{day(row.dateAdded)}</td>
                  <td className={td} data-label="تاريخ التعديل" dir="ltr">{day(row.dateModified)}</td>
                  <td className={td} data-label="الإجراء">
                    <Link href={`/seller/orders?orderId=${row.orderId}`} className="text-xs text-brand-700 hover:underline">
                      عرض الطلب
                    </Link>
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
