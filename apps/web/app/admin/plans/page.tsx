import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { adminPlans, adminState } from "@/lib/api/admin";
import { EmptyState, PageHeader, StatusPill, tableHead, tableWrap, td, th } from "../ui";

export const metadata: Metadata = { title: "خطط الاشتراك" };
export const instant = false;

/** خطط الاشتراك, in the old screen's own columns. */
export default async function AdminPlansPage() {
  const state = await adminState();
  if (!state) redirect("/admin/login");
  if (state.setupRequired) redirect("/admin/setup");
  if (!state.signedIn) redirect("/admin/login");

  let items: Awaited<ReturnType<typeof adminPlans>>["items"] = [];
  let failed = false;
  try {
    items = (await adminPlans()).items;
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) redirect("/admin/login");
    failed = true;
  }

  return (
    <div className="space-y-4">
      <PageHeader title="خطط الاشتراك" meta={`${items.length} خطة`} />

      {failed ? (
        <EmptyState>تعذّر قراءة الخطط الآن. جرّب تحديث الصفحة.</EmptyState>
      ) : items.length === 0 ? (
        <EmptyState>مفيش خطط اشتراك لسه.</EmptyState>
      ) : (
        <div className={tableWrap}>
          <table className="w-full text-sm">
            <thead className={tableHead}>
              <tr>
                <th className={th}>اسم خطة الاشتراك</th>
                <th className={th}>الحالة</th>
                <th className={th}>رقم المنتج</th>
                <th className={th}>صلاحية</th>
                <th className={th}>عمل</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {items.map((row) => (
                <tr key={row.planId}>
                  <td className={td} data-label="اسم خطة الاشتراك">{row.name}</td>
                  <td className={td} data-label="الحالة">
                    <StatusPill tone={row.status ? "ok" : "warn"}>{row.status ? "مفعّل" : "موقوف"}</StatusPill>
                  </td>
                  <td className={td} data-label="رقم المنتج" dir="ltr">{row.productLimit}</td>
                  <td className={td} data-label="صلاحية" dir="ltr">{row.validity}</td>
                  <td className={td} data-label="عمل">
                    <span className="text-xs text-muted" dir="ltr">#{row.planId} · {row.price.toFixed(3)}</span>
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
