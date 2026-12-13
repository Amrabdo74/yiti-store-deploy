import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { Suspense } from "react";
import {
  adminAttributes,
  adminCreateAttribute,
  adminCreateAttributeGroup,
  adminDeleteAttribute,
  adminDeleteAttributeGroup,
  adminRenameAttributeGroup,
  adminState,
  adminUpdateAttribute,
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

export const metadata: Metadata = { title: "مواصفات المنتجات" };

/** Runs one admin action and comes back with either a notice or the reason. */
async function run(action: () => Promise<unknown>, back: string) {
  "use server";
  try {
    await action();
  } catch (failure) {
    if (failure instanceof ApiError) redirect(`${back}?error=${encodeURIComponent(failure.message)}`);
    throw failure;
  }
  revalidatePath("/admin/attributes");
  redirect(`${back}?ok=1`);
}

/**
 * The attributes a product is described by.
 *
 * The old admin lists them in one table: the description name, the kind of
 * description (its group) and the sort order. A group is the bucket an
 * attribute lives in, and a group or an attribute that products still point at
 * cannot be removed, because the product would then describe itself with
 * something that no longer exists.
 */
export default async function AttributesPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const state = await adminState();
  if (!state) redirect("/admin/login");
  if (!state.signedIn) redirect("/admin/login");
  const { ok, error } = await searchParams;

  async function createAttribute(formData: FormData) {
    "use server";
    const groupId = Number(formData.get("groupId"));
    const name = String(formData.get("name") ?? "").trim();
    const sortOrder = Number(formData.get("sortOrder") ?? 0);
    if (!Number.isInteger(groupId) || name === "") {
      redirect(`/admin/attributes?error=${encodeURIComponent("الاسم ونوع الوصف مطلوبين.")}`);
    }
    await run(() => adminCreateAttribute(groupId, name, Number.isFinite(sortOrder) ? sortOrder : 0), "/admin/attributes");
  }

  async function updateAttribute(formData: FormData) {
    "use server";
    const id = Number(formData.get("id"));
    const name = String(formData.get("name") ?? "").trim();
    const groupId = Number(formData.get("groupId"));
    const sortOrder = Number(formData.get("sortOrder") ?? 0);
    if (!Number.isInteger(id)) return;
    await run(
      () =>
        adminUpdateAttribute(id, {
          ...(name !== "" ? { name } : {}),
          ...(Number.isInteger(groupId) ? { groupId } : {}),
          ...(Number.isFinite(sortOrder) ? { sortOrder } : {}),
        }),
      "/admin/attributes",
    );
  }

  async function deleteAttribute(formData: FormData) {
    "use server";
    const id = Number(formData.get("id"));
    if (!Number.isInteger(id)) return;
    await run(() => adminDeleteAttribute(id), "/admin/attributes");
  }

  async function createGroup(formData: FormData) {
    "use server";
    const name = String(formData.get("name") ?? "").trim();
    if (name === "") redirect(`/admin/attributes?error=${encodeURIComponent("اسم المجموعة مطلوب.")}`);
    await run(() => adminCreateAttributeGroup(name), "/admin/attributes");
  }

  async function renameGroup(formData: FormData) {
    "use server";
    const id = Number(formData.get("id"));
    const name = String(formData.get("name") ?? "").trim();
    if (!Number.isInteger(id) || name === "") return;
    await run(() => adminRenameAttributeGroup(id, name), "/admin/attributes");
  }

  async function deleteGroup(formData: FormData) {
    "use server";
    const id = Number(formData.get("id"));
    if (!Number.isInteger(id)) return;
    await run(() => adminDeleteAttributeGroup(id), "/admin/attributes");
  }

  return (
    <div className="space-y-4">
      <PageHeader title="مواصفات المنتجات" meta="الخصائص اللي بتوصف المنتج في جدول المواصفات." />
      {error ? <ErrorNote>{error}</ErrorNote> : null}
      {ok ? <Notice>تم الحفظ.</Notice> : null}

      <Suspense fallback={<div className="h-64 animate-pulse rounded-[var(--radius-card)] border border-line bg-surface" />}>
        <Body
          createAttribute={createAttribute}
          updateAttribute={updateAttribute}
          deleteAttribute={deleteAttribute}
          createGroup={createGroup}
          renameGroup={renameGroup}
          deleteGroup={deleteGroup}
        />
      </Suspense>
    </div>
  );
}

type Actions = {
  createAttribute: (formData: FormData) => Promise<void>;
  updateAttribute: (formData: FormData) => Promise<void>;
  deleteAttribute: (formData: FormData) => Promise<void>;
  createGroup: (formData: FormData) => Promise<void>;
  renameGroup: (formData: FormData) => Promise<void>;
  deleteGroup: (formData: FormData) => Promise<void>;
};

async function Body(actions: Actions) {
  let data;
  try {
    data = await adminAttributes();
  } catch (failure) {
    if (failure instanceof ApiError) return <ErrorNote>{failure.message}</ErrorNote>;
    throw failure;
  }
  const { rows, groups } = data;

  return (
    <div className="space-y-4">
      <section className="rounded-[var(--radius-card)] border border-line bg-surface p-4">
        <h2 className="mb-3 text-sm font-semibold text-ink">إضافة</h2>
        <form action={actions.createAttribute} className="flex flex-wrap items-end gap-3">
          <label className="space-y-1">
            <span className={fieldLabel}>اسم الوصف</span>
            <input name="name" required maxLength={64} className={`${input} w-56`} />
          </label>
          <label className="space-y-1">
            <span className={fieldLabel}>نوع الوصف</span>
            <select name="groupId" required className={`${input} w-48`} defaultValue={groups[0]?.id ?? ""}>
              {groups.length === 0 ? <option value="">مفيش مجموعات</option> : null}
              {groups.map((group) => (
                <option key={group.id} value={group.id}>
                  {group.name || "—"}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1">
            <span className={fieldLabel}>ترتيب الفرز</span>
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
              <th className={th}>اسم الوصف</th>
              <th className={th}>نوع الوصف</th>
              <th className={th}>ترتيب الفرز</th>
              <th className={th}>تحرير</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((row) => (
              <tr key={row.id}>
                <td className={`${td} text-ink`} data-label="اسم الوصف">{row.name || "—"}</td>
                <td className={`${td} text-ink-soft`} data-label="نوع الوصف">{row.groupName || "—"}</td>
                <td className={`${td} text-ink-soft`} dir="ltr" data-label="ترتيب الفرز">{row.sortOrder}</td>
                <td className={td} data-label="تحرير">
                  <details>
                    <summary className="cursor-pointer text-xs text-brand-700">تحرير</summary>
                    <div className="mt-2 space-y-2">
                      <form action={actions.updateAttribute} className="flex flex-wrap items-end gap-2">
                        <input type="hidden" name="id" value={row.id} />
                        <label className="space-y-1">
                          <span className={fieldLabel}>اسم الوصف</span>
                          <input name="name" defaultValue={row.name} maxLength={64} className={`${input} w-44`} />
                        </label>
                        <label className="space-y-1">
                          <span className={fieldLabel}>نوع الوصف</span>
                          <select name="groupId" defaultValue={row.groupId} className={`${input} w-40`}>
                            {groups.map((group) => (
                              <option key={group.id} value={group.id}>
                                {group.name || "—"}
                              </option>
                            ))}
                          </select>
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
                        <button type="submit" className={btnPrimary}>
                          حفظ
                        </button>
                      </form>
                      <form action={actions.deleteAttribute}>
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
                <td className={`${td} text-muted`} colSpan={4}>
                  مفيش خصائص لسه.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>

      <details className="rounded-[var(--radius-card)] border border-line bg-surface p-4">
        <summary className="cursor-pointer text-sm font-semibold text-ink">مجموعات الخصائص (نوع الوصف)</summary>
        <div className="mt-3 space-y-3">
          <form action={actions.createGroup} className="flex flex-wrap items-end gap-2">
            <label className="space-y-1">
              <span className={fieldLabel}>مجموعة جديدة</span>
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
                <span className="text-xs text-muted">{group.attributeCount} خاصية</span>
                <form action={actions.deleteGroup}>
                  <input type="hidden" name="id" value={group.id} />
                  <ConfirmButton label="حذف المجموعة" message={`حذف مجموعة «${group.name}» وكل خصائصها؟`} />
                </form>
              </li>
            ))}
            {groups.length === 0 ? <li className="text-sm text-muted">مفيش مجموعات خصائص لسه.</li> : null}
          </ul>
        </div>
      </details>
    </div>
  );
}
