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
  tableHead,
  tableWrap,
  td,
  th,
  when,
} from "../ui";

export const metadata: Metadata = { title: "إرجاع الطلب" };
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
        title="إرجاع الطلب"
        meta={failed ? "تعذّر القراءة" : `${rows.length} طلب إرجاع`}
        action={open > 0 ? <StatusPill tone="info">{open} مفتوح</StatusPill> : null}
      />

      {saved ? <Notice>تم التحديث.</Notice> : null}
      {error ? <ErrorNote>تعذّر تنفيذ الطلب. راجع البيانات وجرّب تاني.</ErrorNote> : null}
      {failed ? <ErrorNote>تعذّر قراءة المرتجعات من الخدمة.</ErrorNote> : null}

      {rows.length === 0 && !failed ? <EmptyState>مفيش طلبات إرجاع.</EmptyState> : null}

      <div className={tableWrap}>
        <table className="w-full text-sm">
          <thead className={tableHead}>
            <tr>
              <th className={th}>رقم الإرجاع</th>
              <th className={th}>رقم الطلب</th>
              <th className={th}>العميل</th>
              <th className={th}>اسم المنتج</th>
              <th className={th}>النوع</th>
              <th className={th}>الحالة</th>
              <th className={th}>تاريخ الإضافة</th>
              <th className={th}>تاريخ التعديل</th>
              <th className={th}>تحرير</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((row) => (
              <tr key={row.id}>
                <td className={`${td} text-ink-soft`} dir="ltr" data-label="رقم الإرجاع">{row.id}</td>
                <td className={`${td} text-ink-soft`} data-label="رقم الطلب">
                  <Link href={`/admin/orders/${row.orderId}`} className="text-brand-700 hover:underline" dir="ltr">
                    {row.orderId}
                  </Link>
                </td>
                <td className={`${td} text-ink`} dir="auto" data-label="العميل">{row.customer || "—"}</td>
                <td className={`${td} text-ink`} dir="auto" data-label="اسم المنتج">
                  {row.product || "منتج بدون اسم"}
                  <span className="block text-xs text-muted">كمية {row.quantity}</span>
                </td>
                <td className={`${td} text-ink-soft`} data-label="النوع">{row.typeName || "—"}</td>
                <td className={td} data-label="الحالة">
                  <StatusPill tone={orderTone(row.statusId, row.statusName)}>
                    {row.statusName || "بدون حالة"}
                  </StatusPill>
                </td>
                <td className={`${td} whitespace-nowrap text-xs text-ink-soft`} dir="ltr" data-label="تاريخ الإضافة">
                  {when(row.dateAdded)}
                </td>
                <td className={`${td} whitespace-nowrap text-xs text-ink-soft`} dir="ltr" data-label="تاريخ التعديل">
                  {row.dateModified ? row.dateModified.slice(0, 16) : "—"}
                </td>
                <td className={td} data-label="تحرير">
                  <details>
                    <summary className="cursor-pointer text-xs text-brand-700 hover:underline">تحرير</summary>
                    <div className="mt-2 space-y-2">
                      <StatusPill tone={row.opened ? "info" : "neutral"}>{row.opened ? "مفتوح" : "مغلق"}</StatusPill>
                      {row.comment ? (
                        <p className="w-full max-w-[420px] whitespace-pre-line text-sm leading-6 text-ink-soft" dir="auto">
                          {row.comment}
                        </p>
                      ) : null}
                      <form action={changeStatus} className="flex flex-wrap items-end gap-2">
                        <input type="hidden" name="returnId" value={row.id} />
                        <label className="block w-[170px] shrink-0">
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
                        <label className="block min-w-[180px] flex-1">
                          <span className={`mb-1 block ${fieldLabel}`}>ملاحظة</span>
                          <input name="comment" maxLength={1000} placeholder="اختياري" className={input} />
                        </label>
                        <label className="flex h-[38px] items-center gap-1.5 whitespace-nowrap text-xs text-ink-soft">
                          <input type="checkbox" name="notify" className="size-4" />
                          إشعار
                        </label>
                        <button type="submit" className={btnPrimary}>
                          حفظ
                        </button>
                      </form>
                    </div>
                  </details>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
