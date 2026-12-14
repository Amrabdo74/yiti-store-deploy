import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { adminSellerOrders, adminState } from "@/lib/api/admin";
import { EmptyState, ErrorNote, PageHeader, StatusPill, tableHead, tableWrap, td, th, when } from "../ui";

export const metadata: Metadata = { title: "طلبات المبيعات" };
export const instant = false;

/** A seller's share of each order, in the old admin's own columns. */
export default async function SellerOrdersPage() {
  const state = await adminState();
  if (!state) redirect("/admin/login");
  if (state.setupRequired) redirect("/admin/setup");
  if (!state.signedIn) redirect("/admin/login");

  let rows: Awaited<ReturnType<typeof adminSellerOrders>>["rows"] = [];
  let failed = false;
  try {
    ({ rows } = await adminSellerOrders());
  } catch (failure) {
    if (failure instanceof ApiError && failure.status === 401) redirect("/admin/login");
    failed = true;
  }

  return (
    <div className="space-y-4">
      <PageHeader title="طلبات المبيعات" meta={`${rows.length} طلب`} />

      {failed ? <ErrorNote>تعذّر قراءة طلبات البائعين.</ErrorNote> : null}
      {rows.length === 0 && !failed ? <EmptyState>مفيش طلبات بائعين.</EmptyState> : null}

      {rows.length > 0 ? (
        <div className={tableWrap}>
          {/* The name column keeps its width and the table scrolls sideways on a narrow screen. */}
          <div className="overflow-x-auto">
          <table className="w-full min-w-[1280px] text-sm">
            <thead className={tableHead}>
              <tr>
                <th className={th}>رقم الطلبية</th>
                <th className={th}>عميل</th>
                <th className={`${th} min-w-[560px]`}>
                  <span className="grid grid-cols-[minmax(330px,1fr)_130px_110px_60px] gap-x-3 text-xs font-semibold">
                    <span>اسم</span>
                    <span>متجر البائع</span>
                    <span>الحالة</span>
                    <span>الشحن</span>
                  </span>
                </th>
                <th className={th}>حالة المسؤول</th>
                <th className={th}>العمولات</th>
                <th className={th}>مجموع</th>
                <th className={th}>تاريخ الإضافة</th>
                <th className={th}>تاريخ التعديل</th>
                <th className={th}>إجراء</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map((row) => (
                <tr key={row.id}>
                  <td className={`${td} text-ink-soft`} data-label="رقم الطلبية">
                    <Link href={`/admin/orders/${row.orderId}`} className="text-brand-700 hover:underline" dir="ltr">
                      {row.orderId}
                    </Link>
                  </td>
                  <td className={`${td} text-ink`} dir="auto" data-label="عميل">{row.customer || "—"}</td>
                  <td className={`${td} text-ink-soft`} data-label="اسم · متجر البائع · الحالة · الشحن">
                    {/*
                      The old row sets these four as four sub-columns inside one cell, one line each.
                      When the store and the status are both empty the pair prints one dash, not two,
                      so an empty pair does not read as a value.
                    */}
                    <div className="grid grid-cols-[minmax(330px,1fr)_130px_110px_60px] items-center gap-x-3 text-xs leading-5">
                      <span className="text-ink" dir="auto" title={row.products || undefined}>
                        {row.products || "—"}
                      </span>
                      {row.store || row.orderStatus ? (
                        <>
                          <span className="truncate" dir="auto" title={row.store || undefined}>
                            {row.store || "—"}
                          </span>
                          <span className="truncate">{row.orderStatus || "—"}</span>
                        </>
                      ) : (
                        <span className="col-span-2">—</span>
                      )}
                      <span className="tabular-nums" dir="ltr">{row.shipping}</span>
                    </div>
                  </td>
                  <td className={td} data-label="حالة المسؤول">
                    <StatusPill tone={row.adminStatus === "جديد" ? "warn" : "neutral"}>{row.adminStatus}</StatusPill>
                  </td>
                  <td className={`${td} text-ink-soft`} dir="ltr" data-label="العمولات">{row.commission}</td>
                  <td className={`${td} text-ink`} dir="ltr" data-label="مجموع">{row.total}</td>
                  <td className={`${td} whitespace-nowrap text-xs text-ink-soft`} dir="ltr" data-label="تاريخ الإضافة">
                    {when(row.dateAdded)}
                  </td>
                  <td className={`${td} whitespace-nowrap text-xs text-ink-soft`} dir="ltr" data-label="تاريخ التعديل">
                    {when(row.dateModified)}
                  </td>
                  <td className={td} data-label="إجراء">
                    <Link href={`/admin/orders/${row.orderId}`} className="text-brand-700 hover:underline">
                      تحرير
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        </div>
      ) : null}
    </div>
  );
}
