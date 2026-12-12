import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { Suspense } from "react";
import {
  adminCreateCustomerGroup,
  adminCustomerGroups,
  adminDeleteCustomerGroup,
  adminState,
  adminUpdateCustomerGroup,
} from "@/lib/api/admin";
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

export const metadata: Metadata = { title: "مجموعات العملاء" };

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
 * The groups customers are filed under.
 *
 * The old store used them for approvals and for price and reward differences,
 * so the rows are its own `oc_customer_group` rows. A group with customers in it
 * cannot be removed: the customers would be left pointing at nothing.
 */
export default async function CustomerGroupsPage({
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
    const description = String(formData.get("description") ?? "").trim();
    if (name === "") redirect(`/admin/customer-groups?error=${encodeURIComponent("اسم المجموعة مطلوب.")}`);
    await run(() => adminCreateCustomerGroup({ name, description }), "/admin/customer-groups");
  }

  async function update(formData: FormData) {
    "use server";
    const id = Number(formData.get("id"));
    const name = String(formData.get("name") ?? "").trim();
    const description = String(formData.get("description") ?? "").trim();
    const approval = String(formData.get("approval") ?? "") === "1";
    if (!Number.isInteger(id) || name === "") return;
    await run(() => adminUpdateCustomerGroup(id, { name, description, approval }), "/admin/customer-groups");
  }

  async function remove(formData: FormData) {
    "use server";
    const id = Number(formData.get("id"));
    if (!Number.isInteger(id)) return;
    await run(() => adminDeleteCustomerGroup(id), "/admin/customer-groups");
  }

  return (
    <div className="space-y-6">
      <PageHeader title="مجموعات العملاء" meta="تصنيف العملاء اللي بيحدد الموافقة والخصومات والنقاط." />
      {error ? <ErrorNote>{error}</ErrorNote> : null}
      {ok ? <Notice>تم الحفظ.</Notice> : null}

      <section className="rounded-[var(--radius-card)] border border-line bg-surface p-4">
        <h2 className="mb-3 text-sm font-semibold text-ink">مجموعة جديدة</h2>
        <form action={create} className="flex flex-wrap items-end gap-3">
          <label className="space-y-1">
            <span className={fieldLabel}>الاسم</span>
            <input name="name" required maxLength={32} className={`${input} w-56`} />
          </label>
          <label className="space-y-1">
            <span className={fieldLabel}>الوصف (اختياري)</span>
            <input name="description" maxLength={255} className={`${input} w-72`} />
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
    ({ rows } = await adminCustomerGroups());
  } catch (failure) {
    if (failure instanceof ApiError) return <ErrorNote>{failure.message}</ErrorNote>;
    throw failure;
  }

  return (
    <div className={tableWrap}>
      <table className="w-full text-sm">
        <thead className={tableHead}>
          <tr>
            <th className={th}>المجموعة</th>
            <th className={th}>الوصف</th>
            <th className={th}>العملاء</th>
            <th className={th}>الموافقة</th>
            <th className={th}>تعديل</th>
            <th className={th}> </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((group) => (
            <tr key={group.id}>
              <td className={`${td} font-medium text-ink`} data-label="المجموعة">{group.name || "—"}</td>
              <td className={`${td} text-ink-soft`} data-label="الوصف">{group.description || "—"}</td>
              <td className={`${td} text-ink-soft`} data-label="العملاء">{group.customerCount}</td>
              <td className={td} data-label="الموافقة">
                <StatusPill tone={group.approval ? "warn" : "neutral"}>
                  {group.approval ? "تحتاج موافقة" : "بدون موافقة"}
                </StatusPill>
              </td>
              <td className={td} data-label="تعديل">
                <form action={update} className="flex flex-wrap items-center gap-2">
                  <input type="hidden" name="id" value={group.id} />
                  <input name="name" defaultValue={group.name} maxLength={32} className={`${input} w-36`} />
                  <input name="description" defaultValue={group.description} maxLength={255} className={`${input} w-56`} />
                  <select name="approval" defaultValue={group.approval ? "1" : "0"} className={`${input} w-32`}>
                    <option value="0">بدون موافقة</option>
                    <option value="1">تحتاج موافقة</option>
                  </select>
                  <button type="submit" className="text-xs text-brand-700 hover:underline">
                    حفظ
                  </button>
                </form>
              </td>
              <td className={td}>
                <form action={remove}>
                  <input type="hidden" name="id" value={group.id} />
                  <ConfirmButton label="حذف" message={`حذف مجموعة «${group.name}»؟`} />
                </form>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
