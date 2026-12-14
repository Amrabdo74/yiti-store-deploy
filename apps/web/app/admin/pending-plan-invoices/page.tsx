import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { adminPendingPlanInvoices, adminState } from "@/lib/api/admin";
import { EmptyState, PageHeader, StatusPill, tableHead, tableWrap, td, th, trHover } from "../ui";

export const metadata: Metadata = { title: "في انتظار فواتير الاشتراك" };
export const instant = false;

/** الفواتير المعلقة: the plan invoices still waiting to be settled, in the old screen's eight columns. */
export default async function AdminPendingPlanInvoicesPage() {
  const state = await adminState();
  if (!state) redirect("/admin/login");
  if (state.setupRequired) redirect("/admin/setup");
  if (!state.signedIn) redirect("/admin/login");

  let items: Awaited<ReturnType<typeof adminPendingPlanInvoices>>["items"] = [];
  let failed = false;
  try {
    items = (await adminPendingPlanInvoices()).items;
  } catch (failure) {
    if (failure instanceof ApiError && failure.status === 401) redirect("/admin/login");
    failed = true;
  }

  return (
    <div className="space-y-4">
      <PageHeader title="في انتظار فواتير الاشتراك" meta={`${items.length} اشتراك`} />

      {failed ? (
        <EmptyState>تعذّر قراءة الفواتير الآن. جرّب تحديث الصفحة.</EmptyState>
      ) : items.length === 0 ? (
        <EmptyState>مفيش فواتير اشتراك معلقة.</EmptyState>
      ) : (
        <div className={tableWrap}>
          <table className="w-full text-sm">
            <thead className={tableHead}>
              <tr>
                <th className={th}>SL</th>
                <th className={th}>اسم الخطة</th>
                <th className={th}>اسم البائع</th>
                <th className={th}>حالة الاشتراك</th>
                <th className={th}>حالة الفاتورة</th>
                <th className={th}>تاريخ البدء</th>
                <th className={th}>إنشاء تاريخ</th>
                <th className={th}>الإجراء</th>
              </tr>
            </thead>
            <tbody>
              {items.map((row) => (
                <tr key={row.id} className={trHover}>
                  <td className={`${td} tabular-nums`} dir="ltr">{row.id}</td>
                  <td className={td}>{row.planName || "—"}</td>
                  <td className={td}>{row.sellerName || "—"}</td>
                  <td className={td}>{row.subscriptionStatus || "—"}</td>
                  <td className={td}>
                    <StatusPill tone={row.invoiceStatus ? "warn" : "neutral"}>{row.invoiceStatus || "—"}</StatusPill>
                  </td>
                  <td className={`${td} tabular-nums`} dir="ltr">{row.startDate || "—"}</td>
                  <td className={`${td} tabular-nums`} dir="ltr">{row.createdDate || "—"}</td>
                  <td className={td}>
                    <span className="text-xs text-muted" dir="ltr">#{row.invoiceId}</span>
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
