import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { sellerPlansRequest } from "@/lib/api/vendor";
import { getVendorProfile, vendorToken } from "@/lib/vendor-session";
import { EmptyState, PageHeader, StatusPill, tableHead, tableWrap, td, th } from "../../admin/ui";

export const metadata: Metadata = { title: "خطة الاشتراك" };
export const instant = false;

function money(value: number) {
  return `${value.toFixed(3)} ر.ع.`;
}

/** The subscription plans on offer, and which one this shop is on. */
export default async function SellerSubscriptionPage() {
  const profile = await getVendorProfile();
  if (!profile) redirect("/seller/login");
  const token = await vendorToken();
  if (!token) redirect("/seller/login");

  let items: Awaited<ReturnType<typeof sellerPlansRequest>>["items"] = [];
  try {
    items = (await sellerPlansRequest(token)).items;
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) redirect("/seller/login");
    throw error;
  }

  return (
    <>
      <PageHeader title="خطة الاشتراك" meta="الخطط المتاحة لمتجرك والخطة الحالية." />
      {items.length === 0 ? (
        <EmptyState>مفيش خطط اشتراك مسجلة في المتجر.</EmptyState>
      ) : (
        <div className={tableWrap}>
          <table className="w-full text-sm">
            <thead className={tableHead}>
              <tr>
                <th className={th}>الخطة</th>
                <th className={th}>المنتجات</th>
                <th className={th}>منتجات مميزة</th>
                <th className={th}>رسوم الانضمام</th>
                <th className={th}>سعر الاشتراك</th>
                <th className={th}>المدة (يوم)</th>
                <th className={th}>الحالة</th>
                <th className={th}>حالة اشتراكك</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {items.map((row) => (
                <tr key={row.planId}>
                  <td className={td} data-label="الخطة">
                    <span className="text-ink">{row.name}</span>
                    {row.isCurrent ? (
                      <span className="ms-2">
                        <StatusPill tone="ok">خطتك الحالية</StatusPill>
                      </span>
                    ) : null}
                  </td>
                  <td className={td} data-label="المنتجات" dir="ltr">{row.products}</td>
                  <td className={td} data-label="منتجات مميزة" dir="ltr">{row.featured}</td>
                  <td className={td} data-label="رسوم الانضمام" dir="ltr">{money(row.joiningFee)}</td>
                  <td className={td} data-label="سعر الاشتراك" dir="ltr">{money(row.price)}</td>
                  <td className={td} data-label="المدة" dir="ltr">{row.validity}</td>
                  <td className={td} data-label="الحالة">
                    <StatusPill tone={row.status ? "ok" : "warn"}>{row.status ? "متاحة" : "مقفولة"}</StatusPill>
                  </td>
                  <td className={td} data-label="اشتراكك">
                    {row.isCurrent ? (
                      <span className="flex flex-wrap items-center gap-2">
                        <StatusPill tone={row.subscribed ? "ok" : "warn"}>
                          {row.subscribed ? "تمكين" : "معاق"}
                        </StatusPill>
                        {row.endsOn ? (
                          <span className="text-xs text-ink-soft" dir="ltr">
                            حتى {row.endsOn.slice(0, 10)}
                          </span>
                        ) : null}
                      </span>
                    ) : (
                      <span className="text-xs text-muted">—</span>
                    )}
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
