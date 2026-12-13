import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { adminOrderRecurring, adminState } from "@/lib/api/admin";
import { EmptyState, ErrorNote, PageHeader, StatusPill, tableHead, tableWrap, td, th, when } from "../ui";

export const metadata: Metadata = { title: "طلبات المدفوعات المتكررة" };
export const instant = false;

/**
 * The orders sold on a recurring profile, in the old admin's own columns.
 *
 * Each row is the order's own copy of the profile it was sold on, so editing a
 * profile later never rewrites what the customer agreed to.
 */
export default async function OrderRecurringPage() {
  const state = await adminState();
  if (!state) redirect("/admin/login");
  if (state.setupRequired) redirect("/admin/setup");
  if (!state.signedIn) redirect("/admin/login");

  let rows: Awaited<ReturnType<typeof adminOrderRecurring>>["rows"] = [];
  let failed = false;
  try {
    ({ rows } = await adminOrderRecurring());
  } catch (failure) {
    if (failure instanceof ApiError && failure.status === 401) redirect("/admin/login");
    failed = true;
  }

  return (
    <div className="space-y-4">
      <PageHeader title="طلبات المدفوعات المتكررة" meta={`${rows.length} طلب`} />

      {failed ? <ErrorNote>تعذّر قراءة طلبات المدفوعات المتكررة.</ErrorNote> : null}
      {rows.length === 0 && !failed ? <EmptyState>مفيش طلبات مدفوعات متكررة.</EmptyState> : null}

      {rows.length > 0 ? (
        <div className={tableWrap}>
          <table className="w-full text-sm">
            <thead className={tableHead}>
              <tr>
                <th className={th}>رقم المدفوعات المتكررة</th>
                <th className={th}>رقم الطلب</th>
                <th className={th}>مرجع الدفع</th>
                <th className={th}>اسم العميل</th>
                <th className={th}>الحالة</th>
                <th className={th}>تاريخ البداية</th>
                <th className={th}>تحرير</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map((row) => (
                <tr key={row.id}>
                  <td className={`${td} text-ink-soft`} dir="ltr" data-label="رقم المدفوعات المتكررة">{row.id}</td>
                  <td className={`${td} text-ink-soft`} data-label="رقم الطلب">
                    <Link href={`/admin/orders/${row.orderId}`} className="text-brand-700 hover:underline" dir="ltr">
                      {row.orderId}
                    </Link>
                  </td>
                  <td className={`${td} text-ink-soft`} dir="ltr" data-label="مرجع الدفع">{row.reference || "—"}</td>
                  <td className={`${td} text-ink`} dir="auto" data-label="اسم العميل">{row.customer || "—"}</td>
                  <td className={td} data-label="الحالة">
                    <StatusPill tone="neutral">{row.statusName}</StatusPill>
                  </td>
                  <td className={`${td} whitespace-nowrap text-xs text-ink-soft`} dir="ltr" data-label="تاريخ البداية">
                    {when(row.dateStart)}
                  </td>
                  <td className={td} data-label="تحرير">
                    <Link href={`/admin/orders/${row.orderId}`} className="text-brand-700 hover:underline">
                      تحرير
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </div>
  );
}
