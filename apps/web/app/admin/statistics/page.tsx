import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { adminState, adminStatistics } from "@/lib/api/admin";
import { EmptyState, PageHeader, tableHead, tableWrap, td, th } from "../ui";

export const metadata: Metadata = { title: "إحصائيات" };
export const instant = false;

/** The old statistics screen names each counter from its own language file. */
const NAMES: Record<string, string> = {
  order_sale: "مبيعات الطلبات",
  order_processing: "طلبات جارية",
  order_complete: "طلبات مكتملة",
  order_other: "طلبات أخرى",
  returns: "طلبات مرتجعة",
  customer: "عملاء منتظرين موافقة التسجيل",
  affiliate: "انتظار موافقة نظام أفليت",
  product: "منتجات انتهت كمياتها",
  review: "تقييمات في انتظار الموافقة",
};

/** إحصائيات: the old report's الاسم · القيمة columns. */
export default async function AdminStatisticsPage() {
  const state = await adminState();
  if (!state) redirect("/admin/login");
  if (state.setupRequired) redirect("/admin/setup");
  if (!state.signedIn) redirect("/admin/login");

  let items: Awaited<ReturnType<typeof adminStatistics>>["items"] = [];
  let failed = false;
  try {
    items = (await adminStatistics()).items;
  } catch (failure) {
    if (failure instanceof ApiError && failure.status === 401) redirect("/admin/login");
    failed = true;
  }

  return (
    <div className="space-y-4">
      <PageHeader title="إحصائيات" meta={`${items.length} مؤشر`} />

      {failed ? (
        <EmptyState>تعذّر قراءة الإحصائيات الآن. جرّب تحديث الصفحة.</EmptyState>
      ) : items.length === 0 ? (
        <EmptyState>مفيش إحصائيات مسجلة لسه.</EmptyState>
      ) : (
        <div className={tableWrap}>
          <table className="w-full text-sm">
            <thead className={tableHead}>
              <tr>
                <th className={th}>الاسم</th>
                <th className={th}>القيمة</th>
              </tr>
            </thead>
            <tbody>
              {items.map((row) => (
                <tr key={row.code}>
                  <td className={td}>{NAMES[row.code] ?? row.code}</td>
                  <td className={`${td} tabular-nums`} dir="ltr">{row.value.toLocaleString("en-OM")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
