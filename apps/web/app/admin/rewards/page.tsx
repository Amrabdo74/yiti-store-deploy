import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { Suspense } from "react";
import { adminAddReward, adminRewards, adminState } from "@/lib/api/admin";
import { ApiError } from "@/lib/api/client";
import { ErrorNote, Notice, PageHeader, btnPrimary, fieldLabel, input, tableHead, tableWrap, td, th } from "../ui";

export const instant = false;

export const metadata: Metadata = { title: "نقاط المكافآت" };

function dateLabel(value: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("ar-EG-u-nu-latn", { dateStyle: "short" }).format(date);
}

/**
 * The points customers have earned, and a way to give or take some.
 *
 * A balance is the sum of the rows in `oc_customer_reward`, the same table the
 * old store wrote to, so a customer's history survives from both stores. Points
 * are only ever added as a new row: the history is the record, and nothing is
 * rewritten.
 */
export default async function RewardsPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const state = await adminState();
  if (!state) redirect("/admin/login");
  if (!state.signedIn) redirect("/admin/login");
  const { ok, error } = await searchParams;

  async function add(formData: FormData) {
    "use server";
    const customerId = Number(formData.get("customerId"));
    const points = Number(formData.get("points"));
    const description = String(formData.get("description") ?? "").trim();
    if (!Number.isInteger(customerId) || !Number.isInteger(points) || points === 0) {
      redirect(`/admin/rewards?error=${encodeURIComponent("عدد النقاط لازم يكون رقم مش صفر.")}`);
    }
    if (description === "") {
      redirect(`/admin/rewards?error=${encodeURIComponent("اكتب سبب إضافة النقاط.")}`);
    }
    try {
      await adminAddReward(customerId, { points, description });
    } catch (failure) {
      if (failure instanceof ApiError) redirect(`/admin/rewards?error=${encodeURIComponent(failure.message)}`);
      throw failure;
    }
    revalidatePath("/admin/rewards");
    redirect("/admin/rewards?ok=1");
  }

  return (
    <div className="space-y-6">
      <PageHeader title="نقاط المكافآت" meta="رصيد كل عميل، وإضافة أو خصم نقاط بسجل واضح." />
      {error ? <ErrorNote>{error}</ErrorNote> : null}
      {ok ? <Notice>تم الحفظ.</Notice> : null}

      <section className="rounded-[var(--radius-card)] border border-line bg-surface p-4">
        <h2 className="mb-3 text-sm font-semibold text-ink">إضافة نقاط</h2>
        <form action={add} className="flex flex-wrap items-end gap-3">
          <label className="space-y-1">
            <span className={fieldLabel}>رقم العميل (customer_id)</span>
            <input name="customerId" type="number" required min={1} className={`${input} w-40`} dir="ltr" />
          </label>
          <label className="space-y-1">
            <span className={fieldLabel}>النقاط (سالب للخصم)</span>
            <input name="points" type="number" required className={`${input} w-32`} dir="ltr" />
          </label>
          <label className="space-y-1">
            <span className={fieldLabel}>السبب</span>
            <input name="description" required maxLength={255} className={`${input} w-72`} />
          </label>
          <button type="submit" className={btnPrimary}>
            حفظ
          </button>
        </form>
        <p className="mt-2 text-xs text-muted">
          رقم العميل بتلاقيه في صفحة العملاء جنب اسمه. الرصيد الجديد بيظهر في القايمة تحت بعد الحفظ.
        </p>
      </section>

      <Suspense fallback={<div className="h-64 animate-pulse rounded-[var(--radius-card)] border border-line bg-surface" />}>
        <Rows />
      </Suspense>
    </div>
  );
}

async function Rows() {
  let rows;
  try {
    ({ rows } = await adminRewards());
  } catch (failure) {
    if (failure instanceof ApiError) return <ErrorNote>{failure.message}</ErrorNote>;
    throw failure;
  }

  if (rows.length === 0) {
    return <div className="rounded-[var(--radius-card)] border border-line bg-surface p-6 text-sm text-muted">مفيش نقاط مسجّلة لأي عميل لسه.</div>;
  }

  return (
    <div className={tableWrap}>
      <table className="w-full text-sm">
        <thead className={tableHead}>
          <tr>
            <th className={th}>العميل</th>
            <th className={th}>البريد</th>
            <th className={th}>الرصيد</th>
            <th className={th}>آخر حركة</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.customerId}>
              <td className={td} data-label="العميل">
                <p className="font-medium text-ink">{row.name || "—"}</p>
                <p className="text-xs text-muted">#{row.customerId}</p>
              </td>
              <td className={`${td} text-ink-soft`} dir="ltr" data-label="البريد">
                {row.email}
              </td>
              <td className={`${td} font-medium ${row.points < 0 ? "text-accent-600" : "text-ink"}`} data-label="الرصيد">{row.points}</td>
              <td className={`${td} text-ink-soft`} data-label="آخر حركة">{dateLabel(row.lastAt)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
