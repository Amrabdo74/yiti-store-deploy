import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { sellerSubscriptionsRequest } from "@/lib/api/vendor";
import { getVendorProfile, vendorToken } from "@/lib/vendor-session";
import { EmptyState, PageHeader, StatusPill, tableHead, tableWrap, td, th, trHover } from "../../admin/ui";

export const metadata: Metadata = { title: "الاشتراكات" };
export const instant = false;

/** الاشتراكات: the plans this shop has subscribed to, in the old screen's seven columns. */
export default async function SellerSubscriptionsPage() {
  const profile = await getVendorProfile();
  if (!profile) redirect("/seller/login");
  const token = await vendorToken();
  if (!token) redirect("/seller/login");

  let items: Awaited<ReturnType<typeof sellerSubscriptionsRequest>>["items"] = [];
  let failed = false;
  try {
    items = (await sellerSubscriptionsRequest(token)).items;
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) redirect("/seller/login");
    failed = true;
  }

  return (
    <div className="space-y-4">
      <PageHeader title="الاشتراكات" meta={`${items.length} اشتراك`} />

      {failed ? (
        <EmptyState>تعذّر قراءة الاشتراكات الآن. جرّب تحديث الصفحة.</EmptyState>
      ) : items.length === 0 ? (
        <EmptyState>مفيش اشتراكات على متجرك لسه.</EmptyState>
      ) : (
        <div className={tableWrap}>
          <table className="w-full text-sm">
            <thead className={tableHead}>
              <tr>
                <th className={th}>اسم الخطة</th>
                <th className={th}>الحالة</th>
                <th className={th}>نشيط</th>
                <th className={th}>تاريخ البدء</th>
                <th className={th}>تاريخ الانتهاء</th>
                <th className={th}>تاريخ الإنشاء</th>
                <th className={th}>عمل</th>
              </tr>
            </thead>
            <tbody>
              {items.map((row) => (
                <tr key={row.id} className={trHover}>
                  <td className={td}>{row.planName}</td>
                  <td className={td}>{row.statusName || "—"}</td>
                  <td className={td}>
                    <StatusPill tone={row.active === "نعم" ? "ok" : "neutral"}>{row.active}</StatusPill>
                  </td>
                  <td className={`${td} tabular-nums`} dir="ltr">{row.startDate || "—"}</td>
                  <td className={`${td} tabular-nums`} dir="ltr">{row.endDate || "—"}</td>
                  <td className={`${td} tabular-nums`} dir="ltr">{row.createdDate || "—"}</td>
                  <td className={td}>
                    <Link href={`/seller/subscription-invoices`} className="text-brand-800 hover:underline">
                      عرض
                    </Link>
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
