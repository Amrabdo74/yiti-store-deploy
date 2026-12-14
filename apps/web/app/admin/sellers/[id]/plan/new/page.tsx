import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { adminAssignSellerPlan, adminPlans, adminSellerPlan, adminState } from "@/lib/api/admin";
import { ErrorNote, PageHeader, btnPrimary, btnSecondary, fieldLabel, input } from "../../../../ui";

export const metadata: Metadata = { title: "تعيين خطة" };
export const instant = false;

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> };

/**
 * خطة, the old managesubscriptionplan/add form: the seller and the plan they are on now, the
 * plan to assign, whether it starts now or at the end of the current plan, and the
 * subscription status. The old flow had a confirmation step between the form and the write;
 * the invoice the write produces is shown on the plan screen afterwards.
 *
 * The old flow also emailed the seller — this does not, per the standing rule.
 */
export default async function AdminAssignPlanPage({ params, searchParams }: Props) {
  const state = await adminState();
  if (!state) redirect("/admin/login");
  if (state.setupRequired) redirect("/admin/setup");
  if (!state.signedIn) redirect("/admin/login");

  const { id } = await params;
  const sellerId = Number(id);
  const { error } = await searchParams;

  let plan: Awaited<ReturnType<typeof adminSellerPlan>> | null = null;
  let plans: Awaited<ReturnType<typeof adminPlans>>["items"] = [];
  try {
    const [view, list] = await Promise.all([adminSellerPlan(sellerId), adminPlans()]);
    plan = view;
    plans = list.items.filter((row) => row.status === 1);
  } catch (failure) {
    if (failure instanceof ApiError && failure.status === 401) redirect("/admin/login");
    plan = null;
  }

  async function assign(formData: FormData) {
    "use server";
    const planId = Number(formData.get("planId") ?? 0);
    if (!Number.isInteger(planId) || planId <= 0) {
      redirect(`/admin/sellers/${sellerId}/plan/new?error=${encodeURIComponent("اختار الخطة.")}`);
    }
    const startNow = String(formData.get("startDate") ?? "0") === "0";
    const status = String(formData.get("subscription_status") ?? "1") === "1";
    try {
      await adminAssignSellerPlan(sellerId, { planId, startNow, status });
    } catch (failure) {
      const message = failure instanceof ApiError ? failure.message : "تعذّر تعيين الخطة.";
      redirect(`/admin/sellers/${sellerId}/plan/new?error=${encodeURIComponent(message)}`);
    }
    redirect(`/admin/sellers/${sellerId}/plan?assigned=1`);
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="تعيين خطة"
        meta={plan ? `${plan.sellerName}${plan.storeName ? ` · ${plan.storeName}` : ""}` : undefined}
        action={
          <Link href={`/admin/sellers/${sellerId}/plan`} className={btnSecondary}>
            رجوع
          </Link>
        }
      />

      {error ? <ErrorNote>{error}</ErrorNote> : null}

      {plan === null ? (
        <p className="text-sm text-muted">تعذّر قراءة البائع.</p>
      ) : (
        <form action={assign} className="space-y-4 rounded-lg border border-line p-4">
          <div className="grid gap-3 md:grid-cols-2">
            <label className="block">
              <span className={fieldLabel}>اسم البائع</span>
              <input value={plan.sellerName} readOnly disabled className={input} />
            </label>
            <label className="block">
              <span className={fieldLabel}>الخطة الحالية</span>
              <input value={plan.currentPlanName || "—"} readOnly disabled className={input} />
            </label>
          </div>

          <label className="block">
            <span className={fieldLabel}>اختر الخطة</span>
            <select name="planId" defaultValue="" className={input} required>
              <option value="">اختر الخطة</option>
              {plans.map((row) => (
                <option key={row.planId} value={row.planId}>
                  {row.name} — {row.price.toFixed(3)} · {row.validity} يوم · {row.productLimit} منتج
                </option>
              ))}
            </select>
          </label>

          <fieldset className="space-y-2">
            <legend className={fieldLabel}>تاريخ البدء</legend>
            <label className="flex items-center gap-2 text-sm">
              <input type="radio" name="startDate" value="0" defaultChecked />
              ابدأ الآن
            </label>
            {plan.currentPlanName ? (
              <label className="flex items-center gap-2 text-sm">
                <input type="radio" name="startDate" value="1" />
                ابدأ في نهاية الخطة الحالية
              </label>
            ) : null}
          </fieldset>

          <label className="block">
            <span className={fieldLabel}>حالة الاشتراك</span>
            <select name="subscription_status" defaultValue="1" className={input}>
              <option value="1">مفعّل</option>
              <option value="0">موقوف</option>
            </select>
          </label>

          <div className="flex items-center gap-2">
            <button type="submit" className={btnPrimary}>
              تعيين الخطة
            </button>
            <Link href={`/admin/sellers/${sellerId}/plan`} className={btnSecondary}>
              إلغاء
            </Link>
          </div>
        </form>
      )}
    </div>
  );
}
