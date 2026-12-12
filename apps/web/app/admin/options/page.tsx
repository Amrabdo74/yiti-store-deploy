import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { Suspense } from "react";
import {
  OPTION_TYPES,
  adminCreateOption,
  adminCreateOptionValue,
  adminDeleteOption,
  adminDeleteOptionValue,
  adminOptions,
  adminRenameOptionValue,
  adminState,
  adminUpdateOption,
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

export const metadata: Metadata = { title: "خيارات المنتج" };

const TYPE_LABELS: Record<string, string> = {
  select: "قائمة منسدلة",
  radio: "اختيار واحد",
  checkbox: "اختيار متعدد",
  input: "خانة نص",
  textarea: "نص طويل",
  file: "ملف",
};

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
 * The options a shopper picks before adding a product to the cart.
 *
 * The type is part of the definition, not a display choice: it is what the old
 * store's product page used to render the control, so it is edited here and
 * kept for the storefront to read.
 */
export default async function OptionsPage({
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
    const type = String(formData.get("type") ?? "select");
    if (name === "") redirect(`/admin/options?error=${encodeURIComponent("اسم الخيار مطلوب.")}`);
    await run(() => adminCreateOption({ name, type }), "/admin/options");
  }

  async function update(formData: FormData) {
    "use server";
    const id = Number(formData.get("id"));
    const name = String(formData.get("name") ?? "").trim();
    const type = String(formData.get("type") ?? "");
    if (!Number.isInteger(id) || name === "") return;
    await run(() => adminUpdateOption(id, { name, type }), "/admin/options");
  }

  async function remove(formData: FormData) {
    "use server";
    const id = Number(formData.get("id"));
    if (!Number.isInteger(id)) return;
    await run(() => adminDeleteOption(id), "/admin/options");
  }

  async function createValue(formData: FormData) {
    "use server";
    const optionId = Number(formData.get("optionId"));
    const name = String(formData.get("name") ?? "").trim();
    if (!Number.isInteger(optionId) || name === "") return;
    await run(() => adminCreateOptionValue(optionId, name), "/admin/options");
  }

  async function renameValue(formData: FormData) {
    "use server";
    const id = Number(formData.get("id"));
    const name = String(formData.get("name") ?? "").trim();
    if (!Number.isInteger(id) || name === "") return;
    await run(() => adminRenameOptionValue(id, name), "/admin/options");
  }

  async function deleteValue(formData: FormData) {
    "use server";
    const id = Number(formData.get("id"));
    if (!Number.isInteger(id)) return;
    await run(() => adminDeleteOptionValue(id), "/admin/options");
  }

  return (
    <div className="space-y-6">
      <PageHeader title="خيارات المنتج" meta="الاختيارات اللي الزائر بيحددها قبل الإضافة للسلة: المقاس، اللون، الإضافة…" />
      {error ? <ErrorNote>{error}</ErrorNote> : null}
      {ok ? <Notice>تم الحفظ.</Notice> : null}

      <section className="rounded-[var(--radius-card)] border border-line bg-surface p-4">
        <h2 className="mb-3 text-sm font-semibold text-ink">خيار جديد</h2>
        <form action={create} className="flex flex-wrap items-end gap-3">
          <label className="space-y-1">
            <span className={fieldLabel}>الاسم (مثال: المقاس)</span>
            <input name="name" required maxLength={128} className={`${input} w-64`} />
          </label>
          <label className="space-y-1">
            <span className={fieldLabel}>النوع</span>
            <select name="type" className={`${input} w-40`} defaultValue="select">
              {OPTION_TYPES.map((type) => (
                <option key={type} value={type}>
                  {TYPE_LABELS[type] ?? type}
                </option>
              ))}
            </select>
          </label>
          <button type="submit" className={btnPrimary}>
            إضافة
          </button>
        </form>
      </section>

      <Suspense fallback={<div className="h-64 animate-pulse rounded-[var(--radius-card)] border border-line bg-surface" />}>
        <Rows update={update} remove={remove} createValue={createValue} renameValue={renameValue} deleteValue={deleteValue} />
      </Suspense>
    </div>
  );
}

type Actions = {
  update: (formData: FormData) => Promise<void>;
  remove: (formData: FormData) => Promise<void>;
  createValue: (formData: FormData) => Promise<void>;
  renameValue: (formData: FormData) => Promise<void>;
  deleteValue: (formData: FormData) => Promise<void>;
};

async function Rows(actions: Actions) {
  let rows;
  try {
    ({ rows } = await adminOptions());
  } catch (failure) {
    if (failure instanceof ApiError) return <ErrorNote>{failure.message}</ErrorNote>;
    throw failure;
  }

  if (rows.length === 0) {
    return <div className="rounded-[var(--radius-card)] border border-line bg-surface p-6 text-sm text-muted">مفيش خيارات لسه.</div>;
  }

  return (
    <div className="space-y-4">
      {rows.map((option) => (
        <section key={option.id} className="rounded-[var(--radius-card)] border border-line bg-surface">
          <header className="flex flex-wrap items-end justify-between gap-3 border-b border-line bg-canvas px-4 py-3">
            <form action={actions.update} className="flex flex-wrap items-end gap-2">
              <input type="hidden" name="id" value={option.id} />
              <label className="space-y-1">
                <span className={fieldLabel}>الاسم</span>
                <input name="name" defaultValue={option.name} maxLength={128} className={`${input} w-52`} />
              </label>
              <label className="space-y-1">
                <span className={fieldLabel}>النوع</span>
                <select name="type" defaultValue={option.type} className={`${input} w-36`}>
                  {OPTION_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {TYPE_LABELS[type] ?? type}
                    </option>
                  ))}
                </select>
              </label>
              <button type="submit" className="pb-2 text-xs text-brand-700 hover:underline">
                حفظ
              </button>
            </form>
            <form action={actions.remove} className="pb-2">
              <input type="hidden" name="id" value={option.id} />
              <ConfirmButton label="حذف الخيار" message={`حذف خيار «${option.name}» وكل قيمه؟`} />
            </form>
          </header>

          <div className={`${tableWrap} rounded-none border-0`}>
            <table className="w-full text-sm">
              <thead className={tableHead}>
                <tr>
                  <th className={th}>القيمة</th>
                  <th className={th}>تعديل</th>
                  <th className={th}> </th>
                </tr>
              </thead>
              <tbody>
                {option.values.length === 0 ? (
                  <tr>
                    <td className={`${td} text-muted`} colSpan={3}>
                      مفيش قيم في الخيار ده.
                    </td>
                  </tr>
                ) : (
                  option.values.map((value) => (
                    <tr key={value.id}>
                      <td className={`${td} font-medium text-ink`} data-label="القيمة">{value.name || "—"}</td>
                      <td className={td} data-label="تعديل">
                        <form action={actions.renameValue} className="flex items-center gap-2">
                          <input type="hidden" name="id" value={value.id} />
                          <input name="name" defaultValue={value.name} maxLength={128} className={`${input} w-40`} />
                          <button type="submit" className="text-xs text-brand-700 hover:underline">
                            حفظ
                          </button>
                        </form>
                      </td>
                      <td className={td}>
                        <form action={actions.deleteValue}>
                          <input type="hidden" name="id" value={value.id} />
                          <ConfirmButton label="حذف" message={`حذف «${value.name}»؟`} />
                        </form>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <form action={actions.createValue} className="flex flex-wrap items-end gap-2 border-t border-line px-4 py-3">
            <input type="hidden" name="optionId" value={option.id} />
            <input name="name" required maxLength={128} placeholder="قيمة جديدة" className={`${input} w-48`} />
            <button type="submit" className="text-xs text-brand-700 hover:underline">
              إضافة قيمة
            </button>
          </form>
        </section>
      ))}
    </div>
  );
}
