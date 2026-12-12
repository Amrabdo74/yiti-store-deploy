import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { Suspense } from "react";
import { adminApprovals, adminDecideApproval, adminState } from "@/lib/api/admin";
import { ApiError } from "@/lib/api/client";
import { EmptyState, ErrorNote, Notice, PageHeader, StatusPill, tableHead, tableWrap, td, th } from "../ui";

export const instant = false;

export const metadata: Metadata = { title: "موافقات العملاء" };

const TYPE_LABELS: Record<string, string> = {
  customer: "حساب جديد",
  payment: "وسيلة دفع",
  address: "عنوان جديد",
};

function dateLabel(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("ar-EG-u-nu-latn", { dateStyle: "short", timeStyle: "short" }).format(date);
}

/**
 * Customers (and their addresses or payment methods) waiting for approval.
 *
 * Approving switches the account on and clears the request; refusing clears it
 * and leaves the account closed. Either way the request disappears from this
 * list, so nothing sits here twice.
 */
export default async function ApprovalsPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const state = await adminState();
  if (!state) redirect("/admin/login");
  if (!state.signedIn) redirect("/admin/login");
  const { ok, error } = await searchParams;

  async function decide(formData: FormData) {
    "use server";
    const customerId = Number(formData.get("customerId"));
    const approve = String(formData.get("approve")) === "1";
    if (!Number.isInteger(customerId)) return;
    try {
      await adminDecideApproval(customerId, approve);
    } catch (failure) {
      if (failure instanceof ApiError) redirect(`/admin/approvals?error=${encodeURIComponent(failure.message)}`);
      throw failure;
    }
    revalidatePath("/admin/approvals");
    redirect("/admin/approvals?ok=1");
  }

  return (
    <div className="space-y-4">
      <PageHeader title="موافقات العملاء" meta="حسابات وعناوين ووسائل دفع مستنية موافقة قبل ما تشتغل." />
      {error ? <ErrorNote>{error}</ErrorNote> : null}
      {ok ? <Notice>تم الحفظ.</Notice> : null}

      <Suspense fallback={<div className="h-64 animate-pulse rounded-[var(--radius-card)] border border-line bg-surface" />}>
        <Rows decide={decide} />
      </Suspense>
    </div>
  );
}

async function Rows({ decide }: { decide: (formData: FormData) => Promise<void> }) {
  let rows;
  try {
    ({ rows } = await adminApprovals());
  } catch (failure) {
    if (failure instanceof ApiError) return <ErrorNote>{failure.message}</ErrorNote>;
    throw failure;
  }

  if (rows.length === 0) return <EmptyState>مفيش طلبات موافقة معلّقة.</EmptyState>;

  return (
    <div className={tableWrap}>
      <table className="w-full text-sm">
        <thead className={tableHead}>
          <tr>
            <th className={th}>العميل</th>
            <th className={th}>المجموعة</th>
            <th className={th}>نوع الطلب</th>
            <th className={th}>التاريخ</th>
            <th className={th}>الحساب</th>
            <th className={th}>قرار</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={`${row.customerId}-${row.type}`}>
              <td className={td} data-label="العميل">
                <p className="font-medium text-ink">{row.name || "—"}</p>
                <p className="text-xs text-muted" dir="ltr">
                  {row.email}
                </p>
                {row.telephone ? (
                  <p className="text-xs text-muted" dir="ltr">
                    {row.telephone}
                  </p>
                ) : null}
              </td>
              <td className={`${td} text-ink-soft`} data-label="المجموعة">{row.group || "—"}</td>
              <td className={`${td} text-ink-soft`} data-label="نوع الطلب">{TYPE_LABELS[row.type] ?? row.type}</td>
              <td className={`${td} whitespace-nowrap text-ink-soft`} data-label="التاريخ">{dateLabel(row.at)}</td>
              <td className={td} data-label="الحساب">
                <StatusPill tone={row.status ? "ok" : "warn"}>{row.status ? "مفتوح" : "مقفول"}</StatusPill>
              </td>
              <td className={td} data-label="قرار">
                <div className="flex items-center gap-2">
                  <form action={decide}>
                    <input type="hidden" name="customerId" value={row.customerId} />
                    <input type="hidden" name="approve" value="1" />
                    <button type="submit" className="text-xs font-medium text-brand-700 hover:underline">
                      موافقة
                    </button>
                  </form>
                  <form action={decide}>
                    <input type="hidden" name="customerId" value={row.customerId} />
                    <input type="hidden" name="approve" value="0" />
                    <button type="submit" className="text-xs text-accent-600 hover:underline">
                      رفض
                    </button>
                  </form>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
