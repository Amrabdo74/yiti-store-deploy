import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import {
  adminChangeReturnStatus,
  adminReturnStatuses,
  adminReturns,
  adminState,
} from "@/lib/api/admin";
import {
  EmptyState,
  ErrorNote,
  Notice,
  PageHeader,
  StatusPill,
  btnPrimary,
  fieldLabel,
  input,
  orderTone,
  when,
} from "../ui";

export const metadata: Metadata = { title: "المرتجعات" };
export const instant = false;

type Props = { searchParams: Promise<{ saved?: string; error?: string }> };

/** Return requests and the status each one moves to. */
export default async function AdminReturnsPage({ searchParams }: Props) {
  const state = await adminState();
  if (!state) redirect("/admin/login");
  if (state.setupRequired) redirect("/admin/setup");
  if (!state.signedIn) redirect("/admin/login");

  const { saved, error } = await searchParams;

  let rows: Awaited<ReturnType<typeof adminReturns>> = [];
  let statuses: { id: number; name: string }[] = [];
  let failed = false;
  try {
    [rows, statuses] = await Promise.all([adminReturns(), adminReturnStatuses()]);
  } catch (failure) {
    if (failure instanceof ApiError && failure.status === 401) redirect("/admin/login");
    failed = true;
  }

  async function changeStatus(formData: FormData) {
    "use server";
    const returnId = Number(formData.get("returnId") ?? "0");
    const statusId = Number(formData.get("statusId") ?? "0");
    if (!Number.isInteger(returnId) || returnId <= 0 || !Number.isInteger(statusId) || statusId <= 0) {
      redirect("/admin/returns?error=1");
    }
    try {
      await adminChangeReturnStatus(returnId, {
        statusId,
        comment: String(formData.get("comment") ?? "").trim(),
        notify: formData.get("notify") === "on",
      });
    } catch (failure) {
      if (failure instanceof ApiError) redirect("/admin/returns?error=1");
      throw failure;
    }
    redirect("/admin/returns?saved=1");
  }

  const open = rows.filter((row) => row.opened).length;

  return (
    <div className="space-y-4">
      <PageHeader
        title="المرتجعات"
        meta={failed ? "تعذّر القراءة" : `${rows.length} طلب إرجاع`}
        action={open > 0 ? <StatusPill tone="info">{open} مفتوح</StatusPill> : null}
      />

      {saved ? <Notice>تم التحديث.</Notice> : null}
      {error ? <ErrorNote>تعذّر تنفيذ الطلب. راجع البيانات وجرّب تاني.</ErrorNote> : null}
      {failed ? <ErrorNote>تعذّر قراءة المرتجعات من الخدمة.</ErrorNote> : null}

      {rows.length === 0 && !failed ? <EmptyState>مفيش طلبات إرجاع.</EmptyState> : null}

      <ul className="space-y-3">
        {rows.map((row) => (
          <li key={row.id} className="rounded-[var(--radius-card)] border border-line bg-surface">
            <div className="space-y-1.5 p-4">
              <div className="flex flex-wrap items-center gap-2">
                <StatusPill tone={orderTone(row.statusId, row.statusName)}>
                  {row.statusName || "بدون حالة"}
                </StatusPill>
                <span className="min-w-0 text-sm font-medium text-ink" dir="auto">
                  {row.product || "منتج بدون اسم"}
                </span>
                <StatusPill tone={row.opened ? "info" : "neutral"}>
                  {row.opened ? "مفتوح" : "مغلق"}
                </StatusPill>
              </div>

              <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
                <Link
                  href={`/admin/orders/${row.orderId}`}
                  className="text-brand-700 hover:underline"
                >
                  طلب <span dir="ltr">#{row.orderId}</span>
                </Link>
                <span className="text-line-strong">·</span>
                <span dir="auto">{row.customer || "بدون عميل"}</span>
                <span className="text-line-strong">·</span>
                <span>كمية {row.quantity}</span>
                <span className="text-line-strong">·</span>
                <span dir="ltr">{when(row.dateAdded)}</span>
              </p>

              {row.comment ? (
                <p className="w-full text-sm leading-6 text-ink-soft" dir="auto">
                  {row.comment}
                </p>
              ) : null}
            </div>

            <form
              action={changeStatus}
              className="grid gap-3 border-t border-line bg-canvas p-4 sm:grid-cols-[200px_1fr_auto] sm:items-end"
            >
              <input type="hidden" name="returnId" value={row.id} />
              <label className="block">
                <span className={`mb-1 block ${fieldLabel}`}>الحالة الجديدة</span>
                <select name="statusId" required defaultValue="" className={input}>
                  <option value="" disabled>
                    اختر الحالة
                  </option>
                  {statuses.map((status) => (
                    <option key={status.id} value={status.id}>
                      {status.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className={`mb-1 block ${fieldLabel}`}>ملاحظة</span>
                <input name="comment" maxLength={1000} placeholder="اختياري" className={input} />
              </label>
              <div className="flex items-center gap-3 sm:pb-0.5">
                <label className="flex items-center gap-1.5 whitespace-nowrap text-xs text-ink-soft">
                  <input type="checkbox" name="notify" className="size-4" />
                  إشعار
                </label>
                <button type="submit" className={btnPrimary}>
                  حفظ
                </button>
              </div>
            </form>
          </li>
        ))}
      </ul>
    </div>
  );
}
