import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { Suspense } from "react";
import {
  adminDeleteModification,
  adminModifications,
  adminSetModificationStatus,
  adminState,
} from "@/lib/api/admin";
import { ApiError } from "@/lib/api/client";
import { ErrorNote, Notice, PageHeader, StatusPill, tableHead, tableWrap, td, th, when } from "../ui";
import { ConfirmButton } from "../users/confirm-button";

export const instant = false;

export const metadata: Metadata = { title: "ادارة التعديلات" };

const BACK = "/admin/modifications";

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

/**
 * The modifications the extension installer put in place.
 *
 * A modification is not typed in here: the installer writes it with its own XML,
 * and this screen only switches it on or off. Turning one off is how a theme or
 * extension change is backed out without deleting its record.
 */
export default async function ModificationsPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const state = await adminState();
  if (!state) redirect("/admin/login");
  if (!state.signedIn) redirect("/admin/login");
  const { ok, error } = await searchParams;

  async function toggle(formData: FormData) {
    "use server";
    const id = Number(formData.get("id"));
    const status = String(formData.get("status") ?? "") === "1";
    if (!Number.isInteger(id)) return;
    await run(() => adminSetModificationStatus(id, status));
  }

  async function remove(formData: FormData) {
    "use server";
    const id = Number(formData.get("id"));
    if (!Number.isInteger(id)) return;
    await run(() => adminDeleteModification(id));
  }

  return (
    <div className="space-y-4">
      <PageHeader title="ادارة التعديلات" meta="التعديلات اللي مثبتها المتجر، وتشغيلها أو إيقافها." />
      {error ? <ErrorNote>{error}</ErrorNote> : null}
      {ok ? <Notice>تم الحفظ.</Notice> : null}
      <Suspense fallback={<div className="h-64 animate-pulse rounded-[var(--radius-card)] border border-line bg-surface" />}>
        <Rows toggle={toggle} remove={remove} />
      </Suspense>
    </div>
  );
}

async function Rows({
  toggle,
  remove,
}: {
  toggle: (formData: FormData) => Promise<void>;
  remove: (formData: FormData) => Promise<void>;
}) {
  let rows;
  try {
    ({ rows } = await adminModifications());
  } catch (failure) {
    if (failure instanceof ApiError) return <ErrorNote>{failure.message}</ErrorNote>;
    throw failure;
  }

  return (
    <div className={tableWrap}>
      <table className="w-full text-sm">
        <thead className={tableHead}>
          <tr>
            <th className={th}>اسم التعديل</th>
            <th className={th}>المبرمج</th>
            <th className={th}>الاصدار</th>
            <th className={th}>الحالة</th>
            <th className={th}>تاريخ التعديل</th>
            <th className={th}>تحرير</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((row) => (
            <tr key={row.id}>
              <td className={`${td} text-ink`} dir="auto" data-label="اسم التعديل">{row.name || "—"}</td>
              <td className={`${td} text-ink-soft`} dir="auto" data-label="المبرمج">{row.author || "—"}</td>
              <td className={`${td} text-ink-soft`} dir="ltr" data-label="الاصدار">{row.version || "—"}</td>
              <td className={td} data-label="الحالة">
                <StatusPill tone={row.status ? "ok" : "neutral"}>{row.status ? "مفعّل" : "موقوف"}</StatusPill>
              </td>
              <td className={`${td} whitespace-nowrap text-xs text-ink-soft`} dir="ltr" data-label="تاريخ التعديل">
                {when(row.dateAdded)}
              </td>
              <td className={td} data-label="تحرير">
                <details>
                  <summary className="cursor-pointer text-xs text-brand-700">تحرير</summary>
                  <div className="mt-2 flex flex-wrap items-center gap-3">
                    <form action={toggle}>
                      <input type="hidden" name="id" value={row.id} />
                      <input type="hidden" name="status" value={row.status ? "0" : "1"} />
                      <button type="submit" className="text-xs text-brand-700 hover:underline">
                        {row.status ? "إيقاف" : "تشغيل"}
                      </button>
                    </form>
                    <form action={remove}>
                      <input type="hidden" name="id" value={row.id} />
                      <ConfirmButton label="حذف" message={`حذف التعديل «${row.name}»؟`} />
                    </form>
                  </div>
                </details>
              </td>
            </tr>
          ))}
          {rows.length === 0 ? (
            <tr>
              <td className={`${td} text-muted`} colSpan={6}>
                مفيش تعديلات مثبتة.
              </td>
            </tr>
          ) : null}
        </tbody>
      </table>
    </div>
  );
}
