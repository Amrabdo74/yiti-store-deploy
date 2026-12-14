import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { adminSellerPlan, adminState } from "@/lib/api/admin";
import { EmptyState, PageHeader, btnPrimary, btnSecondary, tableHead, tableWrap, td, th } from "../../../ui";

export const metadata: Metadata = { title: "اشتراك البائع" };
export const instant = false;

type Props = { params: Promise<{ id: string }> };

/**
 * عرض الاشتراك, the old managesubscriptionplan/viewAllPlan screen for one seller: the
 * plan the shop is on now, how much of its product allowance is used, and every
 * subscription row with its invoice state and its dates. The old page's actions
 * (تعيين خطة جديدة, تجديد, تنشيط) write plan invoices, so they are not drawn here yet.
 */
export default async function AdminSellerPlanPage({ params }: Props) {
  const state = await adminState();
  if (!state) redirect("/admin/login");
  if (state.setupRequired) redirect("/admin/setup");
  if (!state.signedIn) redirect("/admin/login");

  const { id } = await params;
  const sellerId = Number(id);

  let plan: Awaited<ReturnType<typeof adminSellerPlan>> | null = null;
  try {
    plan = await adminSellerPlan(sellerId);
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) redirect("/admin/login");
    plan = null;
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="اشتراك البائع"
        meta={plan ? `${plan.sellerName}${plan.storeName ? ` · ${plan.storeName}` : ""}` : undefined}
        action={
          <>
            <Link href={`/admin/sellers/${sellerId}/plan/new`} className={btnPrimary}>
              تعيين خطة
            </Link>
            <Link href="/admin/sellers" className={btnSecondary}>
              رجوع
            </Link>
          </>
        }
      />

      {plan === null ? (
        <EmptyState>تعذّر قراءة اشتراك البائع.</EmptyState>
      ) : (
        <>
          <div className="rounded-lg border border-line p-3 text-sm leading-6">
            <div className="text-ink">
              <b>الخطة الحالية</b>: {plan.currentPlanName || "—"}
            </div>
            <div className="text-ink-soft">
              <b className="text-ink">المنتجات المسموحة</b>: {plan.productsUsed}/
              {plan.productsAllowed === null ? "—" : plan.productsAllowed}
            </div>
            {plan.currentPlanEnds ? (
              <div className="text-ink-soft">
                <b className="text-ink">تنتهي في</b>: <span dir="ltr">{plan.currentPlanEnds}</span>
              </div>
            ) : null}
          </div>

          {plan.rows.length === 0 ? (
            <EmptyState>مفيش اشتراكات لهذا البائع.</EmptyState>
          ) : (
            <div className={tableWrap}>
              <table className="w-full text-sm">
                <thead className={tableHead}>
                  <tr>
                    <th className={th}>#</th>
                    <th className={th}>الخطة</th>
                    <th className={th}>الحالة</th>
                    <th className={th}>حالة الفاتورة</th>
                    <th className={th}>تاريخ البداية</th>
                    <th className={th}>تاريخ النهاية</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {plan.rows.map((row) => (
                    <tr key={row.id}>
                      <td className={td} data-label="#" dir="ltr">{row.id}</td>
                      <td className={td} data-label="الخطة">{row.planName}</td>
                      <td className={td} data-label="الحالة">{row.status === 1 ? "مفعّل" : "موقوف"}</td>
                      <td className={td} data-label="حالة الفاتورة">{row.invoiceStatus || "—"}</td>
                      <td className={td} data-label="تاريخ البداية" dir="ltr">{row.startDate ?? "—"}</td>
                      <td className={td} data-label="تاريخ النهاية" dir="ltr">{row.endDate ?? "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}
