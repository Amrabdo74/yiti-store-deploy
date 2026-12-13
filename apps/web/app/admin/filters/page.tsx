import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { Suspense } from "react";
import {
  adminCreateFilter,
  adminCreateFilterGroup,
  adminDeleteFilter,
  adminDeleteFilterGroup,
  adminFilters,
  adminRenameFilterGroup,
  adminState,
  adminUpdateFilter,
} from "@/lib/api/admin";
import { ApiError } from "@/lib/api/client";
import {
  ErrorNote,
  Notice,
  PageHeader,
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

export const metadata: Metadata = { title: "الفلاتر" };

/** Runs one admin action and comes back with either a notice or the reason. */
async function run(action: () => Promise<unknown>, back: string) {
  "use server";
  try {
    await action();
  } catch (failure) {
    if (failure instanceof ApiError) redirect(`${back}?error=${encodeURIComponent(failure.message)}`);
    throw failure;
  }
  revalidatePath("/admin/filters");
  redirect(`${back}?ok=1`);
}

/**
 * The filters a shopper narrows a listing with.
 *
 * The old admin lists the filters themselves with their sort order; a filter
 * still belongs to a group ("اللون"), so the group is picked behind تحرير. A
 * group or a filter that products still point at cannot be removed, because the
 * product would then filter on something that no longer exists.
 */
export default async function FiltersPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const state = await adminState();
  if (!state) redirect("/admin/login");
  if (!state.signedIn) redirect("/admin/login");
  const { ok, error } = await searchParams;

  async function createFilter(formData: FormData) {
    "use server";
    const groupId = Number(formData.get("groupId"));
    const name = String(formData.get("name") ?? "").trim();
    const sortOrder = Number(formData.get("sortOrder") ?? 0);
    if (!Number.isInteger(groupId) || name === "") {
      redirect(`/admin/filters?error=${encodeURIComponent("اسم الفلتر ومجموعته مطلوبين.")}`);
    }
    await run(() => adminCreateFilter(groupId, name, Number.isFinite(sortOrder) ? sortOrder : 0), "/admin/filters");
  }

  async function updateFilter(formData: FormData) {
    "use server";
    const id = Number(formData.get("id"));
    const name = String(formData.get("name") ?? "").trim();
    const groupId = Number(formData.get("groupId"));
    const sortOrder = Number(formData.get("sortOrder") ?? 0);
    if (!Number.isInteger(id)) return;
    await run(
      () =>
        adminUpdateFilter(id, {
          ...(name !== "" ? { name } : {}),
          ...(Number.isInteger(groupId) ? { groupId } : {}),
          ...(Number.isFinite(sortOrder) ? { sortOrder } : {}),
        }),
      "/admin/filters",
    );
  }

  async function deleteFilter(formData: FormData) {
    "use server";
    const id = Number(formData.get("id"));
    if (!Number.isInteger(id)) return;
    await run(() => adminDeleteFilter(id), "/admin/filters");
  }

  async function createGroup(formData: FormData) {
    "use server";
    const name = String(formData.get("name") ?? "").trim();
    if (name === "") redirect(`/admin/filters?error=${encodeURIComponent("اسم المجموعة مطلوب.")}`);
    await run(() => adminCreateFilterGroup(name), "/admin/filters");
  }

  async function renameGroup(formData: FormData) {
    "use server";
    const id = Number(formData.get("id"));
    const name = String(formData.get("name") ?? "").trim();
    if (!Number.isInteger(id) || name === "") return;
    await run(() => adminRenameFilterGroup(id, name), "/admin/filters");
  }

  async function deleteGroup(formData: FormData) {
    "use server";
    const id = Number(formData.get("id"));
    if (!Number.isInteger(id)) return;
    await run(() => adminDeleteFilterGroup(id), "/admin/filters");
  }

  return (
    <div className="space-y-4">
      <PageHeader title="الفلاتر" meta="الفلاتر اللي الزائر بيفلتر بيها في صفحات المنتجات." />
      {error ? <ErrorNote>{error}</ErrorNote> : null}
      {ok ? <Notice>تم الحفظ.</Notice> : null}

      <Suspense fallback={<div className="h-64 animate-pulse rounded-[var(--radius-card)] border border-line bg-surface" />}>
        <Body
          createFilter={createFilter}
          updateFilter={updateFilter}
          deleteFilter={deleteFilter}
          createGroup={createGroup}
          renameGroup={renameGroup}
          deleteGroup={deleteGroup}
        />
      </Suspense>
    </div>
  );
}

type Actions = {
  createFilter: (formData: FormData) => Promise<void>;
  updateFilter: (formData: FormData) => Promise<void>;
  deleteFilter: (formData: FormData) => Promise<void>;
  createGroup: (formData: FormData) => Promise<void>;
  renameGroup: (formData: FormData) => Promise<void>;
  deleteGroup: (formData: FormData) => Promise<void>;
};

async function Body(actions: Actions) {
  let data;
  try {
    data = await adminFilters();
  } catch (failure) {
    if (failure instanceof ApiError) return <ErrorNote>{failure.message}</ErrorNote>;
    throw failure;
  }
  const { rows, groups } = data;

  return (
    <div className="space-y-4">
      <section className="rounded-[var(--radius-card)] border border-line bg-surface p-4">
        <h2 className="mb-3 text-sm font-semibold text-ink">إضافة</h2>
        <form action={actions.createFilter} className="flex flex-wrap items-end gap-3">
          <label className="space-y-1">
            <span className={fieldLabel}>اسم الفلتر</span>
            <input name="name" required maxLength={64} className={`${input} w-56`} />
          </label>
          <label className="space-y-1">
            <span className={fieldLabel}>المجموعة</span>
            <select name="groupId" required className={`${input} w-44`} defaultValue={groups[0]?.id ?? ""}>
              {groups.length === 0 ? <option value="">مفيش مجموعات</option> : null}
              {groups.map((group) => (
                <option key={group.id} value={group.id}>
                  {group.name || "—"}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1">
            <span className={fieldLabel}>فرز الطلب</span>
            <input name="sortOrder" type="number" min={0} defaultValue={0} className={`${input} w-24`} dir="ltr" />
          </label>
          <button type="submit" className={btnPrimary} disabled={groups.length === 0}>
            إضافة
          </button>
        </form>
      </section>

      <div className={tableWrap}>
        <table className="w-full text-sm">
          <thead className={tableHead}>
            <tr>
              <th className={th}>اسم الفلتر</th>
              <th className={th}>فرز الطلب</th>
              <th className={th}>تحرير</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((row) => (
              <tr key={row.id}>
                <td className={`${td} text-ink`} data-label="اسم الفلتر">{row.name || "—"}</td>
                <td className={`${td} text-ink-soft`} dir="ltr" data-label="فرز الطلب">{row.sortOrder}</td>
                <td className={td} data-label="تحرير">
                  <details>
                    <summary className="cursor-pointer text-xs text-brand-700">تحرير</summary>
                    <div className="mt-2 space-y-2">
                      <form action={actions.updateFilter} className="flex flex-wrap items-end gap-2">
                        <input type="hidden" name="id" value={row.id} />
                        <label className="space-y-1">
                          <span className={fieldLabel}>اسم الفلتر</span>
                          <input name="name" defaultValue={row.name} maxLength={64} className={`${input} w-44`} />
                        </label>
                        <label className="space-y-1">
                          <span className={fieldLabel}>المجموعة</span>
                          <select name="groupId" defaultValue={row.groupId} className={`${input} w-40`}>
                            {groups.map((group) => (
                              <option key={group.id} value={group.id}>
                                {group.name || "—"}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label className="space-y-1">
                          <span className={fieldLabel}>فرز الطلب</span>
                          <input
                            name="sortOrder"
                            type="number"
                            min={0}
                            defaultValue={row.sortOrder}
                            className={`${input} w-20`}
                            dir="ltr"
                          />
                        </label>
                        <button type="submit" className={btnPrimary}>
                          حفظ
                        </button>
                      </form>
                      <form action={actions.deleteFilter}>
                        <input type="hidden" name="id" value={row.id} />
                        <ConfirmButton label="حذف" message={`حذف «${row.name}»؟`} />
                      </form>
                    </div>
                  </details>
                </td>
              </tr>
            ))}
            {rows.length === 0 ? (
              <tr>
                <td className={`${td} text-muted`} colSpan={3}>
                  مفيش فلاتر لسه.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>

      <details className="rounded-[var(--radius-card)] border border-line bg-surface p-4">
        <summary className="cursor-pointer text-sm font-semibold text-ink">مجموعات الفلاتر</summary>
        <div className="mt-3 space-y-3">
          <form action={actions.createGroup} className="flex flex-wrap items-end gap-2">
            <label className="space-y-1">
              <span className={fieldLabel}>مجموعة جديدة (مثال: اللون)</span>
              <input name="name" required maxLength={64} className={`${input} w-56`} />
            </label>
            <button type="submit" className={btnPrimary}>
              إضافة مجموعة
            </button>
          </form>
          <ul className="space-y-2">
            {groups.map((group) => (
              <li key={group.id} className="flex flex-wrap items-center gap-3 border-t border-line pt-2">
                <form action={actions.renameGroup} className="flex flex-wrap items-center gap-2">
                  <input type="hidden" name="id" value={group.id} />
                  <input name="name" defaultValue={group.name} maxLength={64} className={`${input} w-52`} />
                  <button type="submit" className="text-xs text-brand-700 hover:underline">
                    حفظ الاسم
                  </button>
                </form>
                <span className="text-xs text-muted">{group.filterCount} فلتر</span>
                <form action={actions.deleteGroup}>
                  <input type="hidden" name="id" value={group.id} />
                  <ConfirmButton label="حذف المجموعة" message={`حذف مجموعة «${group.name}» وكل فلاترها؟`} />
                </form>
              </li>
            ))}
            {groups.length === 0 ? <li className="text-sm text-muted">مفيش مجموعات فلاتر لسه.</li> : null}
          </ul>
        </div>
      </details>
    </div>
  );
}
