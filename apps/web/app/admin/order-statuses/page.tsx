import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { Suspense } from "react";
import {
  adminCreateOrderStatus,
  adminDeleteOrderStatus,
  adminOrderStatuses,
  adminRenameOrderStatus,
  adminState,
} from "@/lib/api/admin";
import { ApiError } from "@/lib/api/client";
import { ErrorNote, Notice, PageHeader, btnPrimary, fieldLabel, input, tableHead, tableWrap, td, th } from "../ui";
import { ConfirmButton } from "../users/confirm-button";

export const instant = false;

export const metadata: Metadata = { title: "حالات الطلب" };

async function run(action: () => Promise<unknown>, back: string) {
  "use server";
  try {
    await action();
  } catch (failure) {
    if (failure instanceof ApiError) redirect(`${back}?error=${encodeURIComponent(failure.message)}`);
    throw failure;
  }
  revalidatePath(back);
  redirect(`${back}?ok=1`);
}

/**
 * The statuses an order moves through.
 *
 * The old store keeps one row per language under the same id, so a name edited
 * here is written for every language the store runs — the order list and the
 * customer's own page then agree.
 */
export default async function OrderStatusesPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const state = await adminState();
  if (!state) redirect("/admin/login");
  if (!state.signedIn) redirect("/admin/login");
  const { ok, error } = await searchParams;

  async function create(formData: FormData) {
    "use server";
    const name = String(formData.get("name") ?? "").trim();
    if (name === "") redirect(`/admin/order-statuses?error=${encodeURIComponent("اسم الحالة مطلوب.")}`);
    await run(() => adminCreateOrderStatus(name), "/admin/order-statuses");
  }

  async function rename(formData: FormData) {
    "use server";
    const id = Number(formData.get("id"));
    const name = String(formData.get("name") ?? "").trim();
    if (!Number.isInteger(id) || name === "") return;
    await run(() => adminRenameOrderStatus(id, name), "/admin/order-statuses");
  }

  async function remove(formData: FormData) {
    "use server";
    const id = Number(formData.get("id"));
    if (!Number.isInteger(id)) return;
    await run(() => adminDeleteOrderStatus(id), "/admin/order-statuses");
  }

  return (
    <div className="space-y-6">
      <PageHeader title="حالات الطلب" meta="الحالات اللي الطلب بيمر بيها، بعدد الطلبات في كل حالة." />
      {error ? <ErrorNote>{error}</ErrorNote> : null}
      {ok ? <Notice>تم الحفظ.</Notice> : null}

      <section className="rounded-[var(--radius-card)] border border-line bg-surface p-4">
        <h2 className="mb-3 text-sm font-semibold text-ink">حالة جديدة</h2>
        <form action={create} className="flex flex-wrap items-end gap-3">
          <label className="space-y-1">
            <span className={fieldLabel}>الاسم (بيتكتب لكل لغات المتجر)</span>
            <input name="name" required maxLength={32} className={`${input} w-64`} />
          </label>
          <button type="submit" className={btnPrimary}>
            إضافة
          </button>
        </form>
      </section>

      <Suspense fallback={<div className="h-64 animate-pulse rounded-[var(--radius-card)] border border-line bg-surface" />}>
        <Rows rename={rename} remove={remove} />
      </Suspense>
    </div>
  );
}

async function Rows({
  rename,
  remove,
}: {
  rename: (formData: FormData) => Promise<void>;
  remove: (formData: FormData) => Promise<void>;
}) {
  let rows;
  try {
    ({ rows } = await adminOrderStatuses());
  } catch (failure) {
    if (failure instanceof ApiError) return <ErrorNote>{failure.message}</ErrorNote>;
    throw failure;
  }

  return (
    <div className={tableWrap}>
      <table className="w-full text-sm">
        <thead className={tableHead}>
          <tr>
            <th className={th}>#</th>
            <th className={th}>الحالة</th>
            <th className={th}>الأسماء باللغات</th>
            <th className={th}>طلبات</th>
            <th className={th}>تعديل</th>
            <th className={th}> </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id}>
              <td className={`${td} text-muted`} data-label="#">{row.id}</td>
              <td className={`${td} font-medium text-ink`} data-label="الحالة">{row.name || "—"}</td>
              <td className={`${td} text-xs text-ink-soft`} data-label="الأسماء باللغات">
                {row.names.map((entry) => (
                  <span key={entry.languageId} className="me-2 whitespace-nowrap">
                    {entry.languageCode}: {entry.name}
                  </span>
                ))}
              </td>
              <td className={`${td} text-ink-soft`} data-label="طلبات">{row.orderCount}</td>
              <td className={td} data-label="تعديل">
                <form action={rename} className="flex items-center gap-2">
                  <input type="hidden" name="id" value={row.id} />
                  <input name="name" defaultValue={row.name} maxLength={32} className={`${input} w-44`} />
                  <button type="submit" className="text-xs text-brand-700 hover:underline">
                    حفظ
                  </button>
                </form>
              </td>
              <td className={td}>
                <form action={remove}>
                  <input type="hidden" name="id" value={row.id} />
                  <ConfirmButton label="حذف" message={`حذف حالة «${row.name}»؟`} />
                </form>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
