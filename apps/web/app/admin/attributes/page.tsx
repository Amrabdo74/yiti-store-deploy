import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { Suspense } from "react";
import {
  adminCreateAttribute,
  adminCreateAttributeGroup,
  adminDeleteAttribute,
  adminDeleteAttributeGroup,
  adminAttributes,
  adminRenameAttribute,
  adminRenameAttributeGroup,
  adminState,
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

export const metadata: Metadata = { title: "الخصائص" };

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
 * A group is the heading ("المواصفات") and the attributes inside it are the
 * rows ("المادة"). A group or an attribute that products still point at cannot
 * be removed, because the product would then describe itself with something
 * that no longer exists.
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

  async function createAttribute(formData: FormData) {
    "use server";
    const groupId = Number(formData.get("groupId"));
    const name = String(formData.get("name") ?? "").trim();
    if (!Number.isInteger(groupId) || name === "") return;
    await run(() => adminCreateAttribute(groupId, name), "/admin/attributes");
  }

  async function renameAttribute(formData: FormData) {
    "use server";
    const id = Number(formData.get("id"));
    const name = String(formData.get("name") ?? "").trim();
    if (!Number.isInteger(id) || name === "") return;
    await run(() => adminRenameAttribute(id, name), "/admin/attributes");
  }

  async function deleteAttribute(formData: FormData) {
    "use server";
    const id = Number(formData.get("id"));
    if (!Number.isInteger(id)) return;
    await run(() => adminDeleteAttribute(id), "/admin/attributes");
  }

  return (
    <div className="space-y-6">
      <PageHeader title="الخصائص" meta="الخصائص ومجموعاتها اللي بتوصف المنتجات وتظهر في جدول المواصفات." />
      {error ? <ErrorNote>{error}</ErrorNote> : null}
      {ok ? <Notice>تم الحفظ.</Notice> : null}

      <section className="rounded-[var(--radius-card)] border border-line bg-surface p-4">
        <h2 className="mb-3 text-sm font-semibold text-ink">مجموعة جديدة</h2>
        <form action={createGroup} className="flex flex-wrap items-end gap-3">
          <label className="space-y-1">
            <span className={fieldLabel}>اسم المجموعة (مثال: المواصفات)</span>
            <input name="name" required maxLength={64} className={`${input} w-64`} />
          </label>
          <button type="submit" className={btnPrimary}>
            إضافة
          </button>
        </form>
      </section>

      <Suspense fallback={<div className="h-64 animate-pulse rounded-[var(--radius-card)] border border-line bg-surface" />}>
        <Groups
          renameGroup={renameGroup}
          deleteGroup={deleteGroup}
          createAttribute={createAttribute}
          renameAttribute={renameAttribute}
          deleteAttribute={deleteAttribute}
        />
      </Suspense>
    </div>
  );
}

type Actions = {
  renameGroup: (formData: FormData) => Promise<void>;
  deleteGroup: (formData: FormData) => Promise<void>;
  createAttribute: (formData: FormData) => Promise<void>;
  renameAttribute: (formData: FormData) => Promise<void>;
  deleteAttribute: (formData: FormData) => Promise<void>;
};

async function Groups(actions: Actions) {
  let groups;
  try {
    ({ groups } = await adminAttributes());
  } catch (failure) {
    if (failure instanceof ApiError) return <ErrorNote>{failure.message}</ErrorNote>;
    throw failure;
  }

  if (groups.length === 0) {
    return <div className="rounded-[var(--radius-card)] border border-line bg-surface p-6 text-sm text-muted">مفيش مجموعات خصائص لسه.</div>;
  }

  return (
    <div className="space-y-4">
      {groups.map((group) => (
        <section key={group.id} className="rounded-[var(--radius-card)] border border-line bg-surface">
          <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-canvas px-4 py-3">
            <form action={actions.renameGroup} className="flex flex-wrap items-center gap-2">
              <input type="hidden" name="id" value={group.id} />
              <input name="name" defaultValue={group.name} maxLength={64} className={`${input} w-56`} />
              <button type="submit" className="text-xs text-brand-700 hover:underline">
                حفظ الاسم
              </button>
            </form>
            <div className="flex items-center gap-3 text-xs text-muted">
              <span>{group.attributes.length} خاصية</span>
              <form action={actions.deleteGroup}>
                <input type="hidden" name="id" value={group.id} />
                <ConfirmButton label="حذف المجموعة" message={`حذف مجموعة «${group.name}» وكل خصائصها؟`} />
              </form>
            </div>
          </header>

          <div className={`${tableWrap} rounded-none border-0`}>
            <table className="w-full text-sm">
              <thead className={tableHead}>
                <tr>
                  <th className={th}>الخصائصة</th>
                  <th className={th}>منتجات</th>
                  <th className={th}>تعديل</th>
                  <th className={th}> </th>
                </tr>
              </thead>
              <tbody>
                {group.attributes.length === 0 ? (
                  <tr>
                    <td className={`${td} text-muted`} colSpan={4}>
                      مفيش قيم في المجموعة دي.
                    </td>
                  </tr>
                ) : (
                  group.attributes.map((attribute) => (
                    <tr key={attribute.id}>
                      <td className={`${td} font-medium text-ink`} data-label="الخصائصة">{attribute.name || "—"}</td>
                      <td className={`${td} text-ink-soft`} data-label="منتجات">{attribute.productCount}</td>
                      <td className={td} data-label="تعديل">
                        <form action={actions.renameAttribute} className="flex items-center gap-2">
                          <input type="hidden" name="id" value={attribute.id} />
                          <input name="name" defaultValue={attribute.name} maxLength={64} className={`${input} w-40`} />
                          <button type="submit" className="text-xs text-brand-700 hover:underline">
                            حفظ
                          </button>
                        </form>
                      </td>
                      <td className={td}>
                        <form action={actions.deleteAttribute}>
                          <input type="hidden" name="id" value={attribute.id} />
                          <ConfirmButton label="حذف" message={`حذف «${attribute.name}»؟`} />
                        </form>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <form action={actions.createAttribute} className="flex flex-wrap items-end gap-2 border-t border-line px-4 py-3">
            <input type="hidden" name="groupId" value={group.id} />
            <input name="name" required maxLength={64} placeholder="خاصية جديدة" className={`${input} w-48`} />
            <button type="submit" className="text-xs text-brand-700 hover:underline">
              إضافة خاصية
            </button>
          </form>
        </section>
      ))}
    </div>
  );
}
