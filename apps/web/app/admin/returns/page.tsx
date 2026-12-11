import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import {
  adminChangeReturnStatus,
  adminReturnStatuses,
  adminReturns,
  adminState,
} from "@/lib/api/admin";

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

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold text-ink">المرتجعات</h1>
        <p className="mt-1 text-sm text-muted">
          {failed ? "تعذّر قراءة المرتجعات" : `${rows.length} طلب إرجاع`}
        </p>
      </div>

      {saved ? (
        <p className="rounded-[var(--radius-card)] border border-line bg-surface px-3 py-2 text-sm text-ink-soft">تم التحديث.</p>
      ) : null}
      {error ? (
        <p className="rounded-[var(--radius-card)] border border-accent-100 bg-accent-100/40 px-3 py-2 text-sm text-accent-600">
          تعذّر تنفيذ الطلب. راجع البيانات.
        </p>
      ) : null}

      {rows.length === 0 && !failed ? (
        <p className="rounded-[var(--radius-card)] border border-line bg-surface px-3 py-6 text-center text-sm text-muted">
          مفيش طلبات إرجاع.
        </p>
      ) : null}

      <ul className="space-y-3">
        {rows.map((row) => (
          <li key={row.id} className="rounded-[var(--radius-card)] border border-line bg-surface p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="text-sm font-medium text-ink">
                  #{row.id} — {row.product}
                </div>
                <div className="mt-1 text-xs text-muted">
                  طلب #{row.orderId} · {row.customer || "—"} · كمية {row.quantity}
                  {row.opened ? " · مفتوح" : ""} · {new Date(row.dateAdded).toISOString().slice(0, 16).replace("T", " ")}
                </div>
                {row.comment ? <p className="mt-1 text-sm text-ink-soft">{row.comment}</p> : null}
              </div>
              <span className={row.statusName ? "text-sm text-ink-soft" : "text-sm text-muted"}>
                {row.statusName || "بدون حالة"}
              </span>
            </div>

            <form action={changeStatus} className="mt-3 grid gap-2 sm:grid-cols-[200px_1fr_auto] sm:items-end">
              <input type="hidden" name="returnId" value={row.id} />
              <label className="block text-xs">
                <span className="mb-1 block font-medium text-ink-soft">الحالة الجديدة</span>
                <select name="statusId" required defaultValue="" className="w-full rounded-[var(--radius-card)] border border-line bg-surface px-3 py-2 text-sm">
                  <option value="" disabled>اختر</option>
                  {statuses.map((status) => (
                    <option key={status.id} value={status.id}>{status.name}</option>
                  ))}
                </select>
              </label>
              <label className="block text-xs">
                <span className="mb-1 block font-medium text-ink-soft">ملاحظة</span>
                <input name="comment" maxLength={1000} className="w-full rounded-[var(--radius-card)] border border-line bg-surface px-3 py-2 text-sm" />
              </label>
              <div className="flex items-center gap-3">
                <label className="flex items-center gap-1.5 text-xs text-ink-soft">
                  <input type="checkbox" name="notify" className="size-4" />
                  إشعار
                </label>
                <button type="submit" className="rounded-[var(--radius-card)] bg-brand-700 px-3 py-2 text-sm font-medium text-white hover:bg-brand-800">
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
