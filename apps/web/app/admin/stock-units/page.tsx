import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { Suspense } from "react";
import {
  adminCreateStockStatus,
  adminCreateUnitClass,
  adminDeleteStockStatus,
  adminDeleteUnitClass,
  adminRenameStockStatus,
  adminState,
  adminStockUnits,
  adminUpdateUnitClass,
} from "@/lib/api/admin";
import { ApiError } from "@/lib/api/client";
import { ErrorNote, Notice, PageHeader, btnPrimary, fieldLabel, input, tableHead, tableWrap, td, th } from "../ui";
import { ConfirmButton } from "../users/confirm-button";

export const instant = false;

export const metadata: Metadata = { title: "المخزون والوحدات" };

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
 * Stock statuses and the units a product is measured in.
 *
 * A status says what the shopper reads next to the price ("متوفر", "تحت
 * الطلب"), and a unit says how the product's length and weight are written. A
 * status or unit that products still use cannot be removed.
 */
export default async function StockUnitsPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const state = await adminState();
  if (!state) redirect("/admin/login");
  if (!state.signedIn) redirect("/admin/login");
  const { ok, error } = await searchParams;

  async function createStatus(formData: FormData) {
    "use server";
    const name = String(formData.get("name") ?? "").trim();
    if (name === "") redirect(`/admin/stock-units?error=${encodeURIComponent("اسم الحالة مطلوب.")}`);
    await run(() => adminCreateStockStatus(name), "/admin/stock-units");
  }

  async function renameStatus(formData: FormData) {
    "use server";
    const id = Number(formData.get("id"));
    const name = String(formData.get("name") ?? "").trim();
    if (!Number.isInteger(id) || name === "") return;
    await run(() => adminRenameStockStatus(id, name), "/admin/stock-units");
  }

  async function deleteStatus(formData: FormData) {
    "use server";
    const id = Number(formData.get("id"));
    if (!Number.isInteger(id)) return;
    await run(() => adminDeleteStockStatus(id), "/admin/stock-units");
  }

  async function createUnit(formData: FormData) {
    "use server";
    const kind = String(formData.get("kind") ?? "length") === "weight" ? "weight" : "length";
    const title = String(formData.get("title") ?? "").trim();
    const unit = String(formData.get("unit") ?? "").trim();
    const value = Number(formData.get("value"));
    if (title === "" || unit === "" || !Number.isFinite(value)) {
      redirect(`/admin/stock-units?error=${encodeURIComponent("اسم الوحدة ورمزها وقيمتها مطلوبين.")}`);
    }
    await run(() => adminCreateUnitClass({ kind, title, unit, value }), "/admin/stock-units");
  }

  async function updateUnit(formData: FormData) {
    "use server";
    const kind = String(formData.get("kind") ?? "length") === "weight" ? "weight" : "length";
    const id = Number(formData.get("id"));
    const title = String(formData.get("title") ?? "").trim();
    const unit = String(formData.get("unit") ?? "").trim();
    const value = Number(formData.get("value"));
    if (!Number.isInteger(id) || title === "" || unit === "" || !Number.isFinite(value)) return;
    await run(() => adminUpdateUnitClass(kind, id, { title, unit, value }), "/admin/stock-units");
  }

  async function deleteUnit(formData: FormData) {
    "use server";
    const kind = String(formData.get("kind") ?? "length") === "weight" ? "weight" : "length";
    const id = Number(formData.get("id"));
    if (!Number.isInteger(id)) return;
    await run(() => adminDeleteUnitClass(kind, id), "/admin/stock-units");
  }

  return (
    <div className="space-y-6">
      <PageHeader title="المخزون والوحدات" meta="حالات المخزون اللي الزائر بيقراها، ووحدات الطول والوزن." />
      {error ? <ErrorNote>{error}</ErrorNote> : null}
      {ok ? <Notice>تم الحفظ.</Notice> : null}

      <Suspense fallback={<div className="h-64 animate-pulse rounded-[var(--radius-card)] border border-line bg-surface" />}>
        <Body
          createStatus={createStatus}
          renameStatus={renameStatus}
          deleteStatus={deleteStatus}
          createUnit={createUnit}
          updateUnit={updateUnit}
          deleteUnit={deleteUnit}
        />
      </Suspense>
    </div>
  );
}

type Actions = {
  createStatus: (formData: FormData) => Promise<void>;
  renameStatus: (formData: FormData) => Promise<void>;
  deleteStatus: (formData: FormData) => Promise<void>;
  createUnit: (formData: FormData) => Promise<void>;
  updateUnit: (formData: FormData) => Promise<void>;
  deleteUnit: (formData: FormData) => Promise<void>;
};

function UnitTable({
  label,
  kind,
  rows,
  actions,
}: {
  label: string;
  kind: "length" | "weight";
  rows: { id: number; title: string; unit: string; value: number; productCount: number }[];
  actions: Actions;
}) {
  return (
    <section className="space-y-3">
      <h2 className="text-sm font-semibold text-ink">{label}</h2>

      <form action={actions.createUnit} className="flex flex-wrap items-end gap-3 rounded-[var(--radius-card)] border border-line bg-surface p-4">
        <input type="hidden" name="kind" value={kind} />
        <label className="space-y-1">
          <span className={fieldLabel}>الاسم</span>
          <input name="title" required maxLength={32} className={`${input} w-36`} />
        </label>
        <label className="space-y-1">
          <span className={fieldLabel}>الرمز</span>
          <input name="unit" required maxLength={4} className={`${input} w-20`} dir="ltr" />
        </label>
        <label className="space-y-1">
          <span className={fieldLabel}>القيمة مقابل الوحدة الأساسية</span>
          <input name="value" type="number" step="0.00000001" required className={`${input} w-40`} dir="ltr" />
        </label>
        <button type="submit" className={btnPrimary}>
          إضافة
        </button>
      </form>

      <div className={tableWrap}>
        <table className="w-full text-sm">
          <thead className={tableHead}>
            <tr>
              <th className={th}>الوحدة</th>
              <th className={th}>الرمز</th>
              <th className={th}>القيمة</th>
              <th className={th}>منتجات</th>
              <th className={th}>تعديل</th>
              <th className={th}> </th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td className={`${td} text-muted`} colSpan={6}>
                  مفيش وحدات مسجّلة.
                </td>
              </tr>
            ) : (
              rows.map((row) => (
                <tr key={row.id}>
                  <td className={`${td} font-medium text-ink`} data-label="الوحدة">{row.title || "—"}</td>
                  <td className={`${td} text-ink-soft`} dir="ltr" data-label="الرمز">
                    {row.unit}
                  </td>
                  <td className={`${td} text-ink-soft`} dir="ltr" data-label="القيمة">
                    {row.value}
                  </td>
                  <td className={`${td} text-ink-soft`} data-label="منتجات">{row.productCount}</td>
                  <td className={td} data-label="تعديل">
                    <form action={actions.updateUnit} className="flex flex-wrap items-center gap-2">
                      <input type="hidden" name="kind" value={kind} />
                      <input type="hidden" name="id" value={row.id} />
                      <input name="title" defaultValue={row.title} maxLength={32} className={`${input} w-32`} />
                      <input name="unit" defaultValue={row.unit} maxLength={4} className={`${input} w-16`} dir="ltr" />
                      <input
                        name="value"
                        type="number"
                        step="0.00000001"
                        defaultValue={row.value}
                        className={`${input} w-28`}
                        dir="ltr"
                      />
                      <button type="submit" className="text-xs text-brand-700 hover:underline">
                        حفظ
                      </button>
                    </form>
                  </td>
                  <td className={td}>
                    <form action={actions.deleteUnit}>
                      <input type="hidden" name="kind" value={kind} />
                      <input type="hidden" name="id" value={row.id} />
                      <ConfirmButton label="حذف" message={`حذف وحدة «${row.title}»؟`} />
                    </form>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

async function Body(actions: Actions) {
  let data;
  try {
    data = await adminStockUnits();
  } catch (failure) {
    if (failure instanceof ApiError) return <ErrorNote>{failure.message}</ErrorNote>;
    throw failure;
  }

  return (
    <div className="space-y-8">
      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-ink">حالات المخزون</h2>

        <form action={actions.createStatus} className="flex flex-wrap items-end gap-3 rounded-[var(--radius-card)] border border-line bg-surface p-4">
          <label className="space-y-1">
            <span className={fieldLabel}>حالة جديدة (بتتكتب لكل لغات المتجر)</span>
            <input name="name" required maxLength={32} className={`${input} w-64`} />
          </label>
          <button type="submit" className={btnPrimary}>
            إضافة
          </button>
        </form>

        <div className={tableWrap}>
          <table className="w-full text-sm">
            <thead className={tableHead}>
              <tr>
                <th className={th}>#</th>
                <th className={th}>الحالة</th>
                <th className={th}>الأسماء باللغات</th>
                <th className={th}>منتجات</th>
                <th className={th}>تعديل</th>
                <th className={th}> </th>
              </tr>
            </thead>
            <tbody>
              {data.statuses.map((status) => (
                <tr key={status.id}>
                  <td className={`${td} text-muted`} data-label="#">{status.id}</td>
                  <td className={`${td} font-medium text-ink`} data-label="الحالة">{status.name || "—"}</td>
                  <td className={`${td} text-xs text-ink-soft`} data-label="الأسماء باللغات">
                    {status.names.map((entry) => (
                      <span key={entry.languageCode} className="me-2 whitespace-nowrap">
                        {entry.languageCode}: {entry.name}
                      </span>
                    ))}
                  </td>
                  <td className={`${td} text-ink-soft`} data-label="منتجات">{status.productCount}</td>
                  <td className={td} data-label="تعديل">
                    <form action={actions.renameStatus} className="flex items-center gap-2">
                      <input type="hidden" name="id" value={status.id} />
                      <input name="name" defaultValue={status.name} maxLength={32} className={`${input} w-40`} />
                      <button type="submit" className="text-xs text-brand-700 hover:underline">
                        حفظ
                      </button>
                    </form>
                  </td>
                  <td className={td}>
                    <form action={actions.deleteStatus}>
                      <input type="hidden" name="id" value={status.id} />
                      <ConfirmButton label="حذف" message={`حذف حالة «${status.name}»؟`} />
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <UnitTable label="وحدات الطول" kind="length" rows={data.lengths} actions={actions} />
      <UnitTable label="وحدات الوزن" kind="weight" rows={data.weights} actions={actions} />
    </div>
  );
}
