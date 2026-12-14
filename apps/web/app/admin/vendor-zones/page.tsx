import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { adminState, adminVendorZones } from "@/lib/api/admin";
import { EmptyState, PageHeader, tableHead, tableWrap, td, th } from "../ui";

export const metadata: Metadata = { title: "مناطق البائع" };
export const instant = false;

/** مناطق البائع: the sellers' own shipping zones, in the old screen's columns. */
export default async function AdminVendorZonesPage() {
  const state = await adminState();
  if (!state) redirect("/admin/login");
  if (state.setupRequired) redirect("/admin/setup");
  if (!state.signedIn) redirect("/admin/login");

  let items: Awaited<ReturnType<typeof adminVendorZones>>["items"] = [];
  let failed = false;
  try {
    items = (await adminVendorZones()).items;
  } catch (failure) {
    if (failure instanceof ApiError && failure.status === 401) redirect("/admin/login");
    failed = true;
  }

  return (
    <div className="space-y-4">
      <PageHeader title="المناطق الجغرافية" meta={`${items.length} منطقة`} />

      {failed ? (
        <EmptyState>تعذّر قراءة المناطق الآن. جرّب تحديث الصفحة.</EmptyState>
      ) : items.length === 0 ? (
        <EmptyState>مفيش مناطق على المتاجر لسه.</EmptyState>
      ) : (
        <div className={tableWrap}>
          <table className="w-full text-sm">
            <thead className={tableHead}>
              <tr>
                <th className={th}>اسم البائع</th>
                <th className={th}>المنطقة</th>
                <th className={th}>الوصف</th>
                <th className={th}>السعر</th>
                <th className={th}>الإجراء</th>
              </tr>
            </thead>
            <tbody>
              {items.map((row) => (
                <tr key={row.id}>
                  <td className={td}>{row.sellerName || "—"}</td>
                  <td className={td}>{row.zoneName || "—"}</td>
                  <td className={td}>{row.zoneDescription || "—"}</td>
                  <td className={`${td} tabular-nums`} dir="ltr">{row.price.toFixed(3)}</td>
                  <td className={td}>
                    {/* The old list's إجراء opens the zone's editor; that form is still to build. */}
                    <span className="text-xs text-muted" dir="ltr">#{row.id}</span>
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
