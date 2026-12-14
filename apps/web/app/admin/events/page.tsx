import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { Suspense } from "react";
import { adminCreateEvent, adminDeleteEvent, adminEvents, adminState, adminUpdateEvent } from "@/lib/api/admin";
import { ApiError } from "@/lib/api/client";
import {
  ErrorNote,
  Notice,
  PageHeader,
  StatusPill,
  btnPrimary,
  fieldLabel,
  input,
  tableHead,
  tableWrap,
  td,
  th,
} from "../ui";
import { ConfirmButton } from "../users/confirm-button";

export const instant = false;

export const metadata: Metadata = { title: "الاحداث" };

const BACK = "/admin/events";

async function run(action: () => Promise<unknown>) {
  "use server";
  try {
    await action();
  } catch (failure) {
    if (failure instanceof ApiError) redirect(`${BACK}?error=${encodeURIComponent(failure.message)}`);
    throw failure;
  }
  revalidatePath(BACK);
  redirect(`${BACK}?ok=1`);
}

/** The event hooks the store fires, in the old admin's own columns. */
export default async function EventsPage({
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
    const code = String(formData.get("code") ?? "").trim();
    const sortOrder = Number(formData.get("sortOrder") ?? 0);
    if (code === "") redirect(`${BACK}?error=${encodeURIComponent("رمز الحدث مطلوب.")}`);
    await run(() => adminCreateEvent({ code, sortOrder: Number.isFinite(sortOrder) ? sortOrder : 0 }));
  }

  async function update(formData: FormData) {
    "use server";
    const id = Number(formData.get("id"));
    const code = String(formData.get("code") ?? "").trim();
    const sortOrder = Number(formData.get("sortOrder") ?? 0);
    const status = String(formData.get("status") ?? "") === "1";
    if (!Number.isInteger(id)) return;
    await run(() =>
      adminUpdateEvent(id, {
        ...(code !== "" ? { code } : {}),
        ...(Number.isFinite(sortOrder) ? { sortOrder } : {}),
        status,
      }),
    );
  }

  async function remove(formData: FormData) {
    "use server";
    const id = Number(formData.get("id"));
    if (!Number.isInteger(id)) return;
    await run(() => adminDeleteEvent(id));
  }

  return (
    <div className="space-y-4">
      <PageHeader title="الاحداث" meta="الأحداث اللي المتجر بيطلقها، وترتيبها." />
      {error ? <ErrorNote>{error}</ErrorNote> : null}
      {ok ? <Notice>تم الحفظ.</Notice> : null}

      <section className="rounded-[var(--radius-card)] border border-line bg-surface p-4">
        <h2 className="mb-3 text-sm font-semibold text-ink">إضافة</h2>
        <form action={create} className="flex flex-wrap items-end gap-3">
          <label className="space-y-1">
            <span className={fieldLabel}>رمز الحدث</span>
            <input name="code" required maxLength={64} className={`${input} w-64`} dir="ltr" />
          </label>
          <label className="space-y-1">
            <span className={fieldLabel}>ترتيب الفرز</span>
            <input name="sortOrder" type="number" min={0} defaultValue={0} className={`${input} w-24`} dir="ltr" />
          </label>
          <button type="submit" className={btnPrimary}>
            إضافة
          </button>
        </form>
      </section>

      <Suspense fallback={<div className="h-64 animate-pulse rounded-[var(--radius-card)] border border-line bg-surface" />}>
        <Rows update={update} remove={remove} />
      </Suspense>
    </div>
  );
}

async function Rows({
  update,
  remove,
}: {
  update: (formData: FormData) => Promise<void>;
  remove: (formData: FormData) => Promise<void>;
}) {
  let rows;
  try {
    ({ rows } = await adminEvents());
  } catch (failure) {
    if (failure instanceof ApiError) return <ErrorNote>{failure.message}</ErrorNote>;
    throw failure;
  }

  return (
    <div className={tableWrap}>
      <table className="w-full text-sm">
        <thead className={tableHead}>
          <tr>
            <th className={th}>رمز الحدث</th>
            <th className={th}>الحالة</th>
            <th className={th}>ترتيب الفرز</th>
            <th className={th}>تحرير</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((row) => (
            <tr key={row.id}>
              <td className={`${td} text-ink`} dir="ltr" data-label="رمز الحدث">{row.code}</td>
              <td className={td} data-label="الحالة">
                <StatusPill tone={row.status ? "ok" : "neutral"}>{row.status ? "مفعّل" : "موقوف"}</StatusPill>
              </td>
              <td className={`${td} text-ink-soft`} dir="ltr" data-label="ترتيب الفرز">{row.sortOrder}</td>
              <td className={td} data-label="تحرير">
                <details>
                  <summary className="cursor-pointer text-xs text-brand-700">تحرير</summary>
                  <div className="mt-2 space-y-2">
                    <form action={update} className="flex flex-wrap items-end gap-2">
                      <input type="hidden" name="id" value={row.id} />
                      <label className="space-y-1">
                        <span className={fieldLabel}>رمز الحدث</span>
                        <input name="code" defaultValue={row.code} maxLength={64} className={`${input} w-56`} dir="ltr" />
                      </label>
                      <label className="space-y-1">
                        <span className={fieldLabel}>ترتيب الفرز</span>
                        <input
                          name="sortOrder"
                          type="number"
                          min={0}
                          defaultValue={row.sortOrder}
                          className={`${input} w-20`}
                          dir="ltr"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className={fieldLabel}>الحالة</span>
                        <select name="status" defaultValue={row.status ? "1" : "0"} className={`${input} w-28`}>
                          <option value="1">مفعّل</option>
                          <option value="0">موقوف</option>
                        </select>
                      </label>
                      <button type="submit" className={btnPrimary}>
                        حفظ
                      </button>
                    </form>
                    <form action={remove}>
                      <input type="hidden" name="id" value={row.id} />
                      <ConfirmButton label="حذف" message={`حذف الحدث «${row.code}»؟`} />
                    </form>
                  </div>
                </details>
              </td>
            </tr>
          ))}
          {rows.length === 0 ? (
            <tr>
              <td className={`${td} text-muted`} colSpan={4}>
                مفيش أحداث.
              </td>
            </tr>
          ) : null}
        </tbody>
      </table>
    </div>
  );
}
