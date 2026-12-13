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

export const metadata: Metadata = { title: "خيارات" };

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
 * The old admin lists the options themselves with their sort order; the type
 * and the values are part of the option, so they are edited behind تحرير. The
 * type is not a display choice: it is what the storefront used to render the
 * control, so it is kept and edited rather than guessed.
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
    const sortOrder = Number(formData.get("sortOrder") ?? 0);
    if (name === "") redirect(`/admin/options?error=${encodeURIComponent("اسم الخيار مطلوب.")}`);
    await run(
      () => adminCreateOption({ name, type, sortOrder: Number.isFinite(sortOrder) ? sortOrder : 0 }),
      "/admin/options",
    );
  }

  async function update(formData: FormData) {
    "use server";
    const id = Number(formData.get("id"));
    const name = String(formData.get("name") ?? "").trim();
    const type = String(formData.get("type") ?? "");
    const sortOrder = Number(formData.get("sortOrder") ?? 0);
    if (!Number.isInteger(id) || name === "") return;
    await run(
      () =>
        adminUpdateOption(id, {
          name,
          ...(type !== "" ? { type } : {}),
          ...(Number.isFinite(sortOrder) ? { sortOrder } : {}),
        }),
      "/admin/options",
    );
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
    <div className="space-y-4">
      <PageHeader title="خيارات" meta="الاختيارات اللي الزائر بيحددها قبل الإضافة للسلة: المقاس، اللون، الإضافة…" />
      {error ? <ErrorNote>{error}</ErrorNote> : null}
      {ok ? <Notice>تم الحفظ.</Notice> : null}

      <section className="rounded-[var(--radius-card)] border border-line bg-surface p-4">
        <h2 className="mb-3 text-sm font-semibold text-ink">إضافة</h2>
        <form action={create} className="flex flex-wrap items-end gap-3">
          <label className="space-y-1">
            <span className={fieldLabel}>اسم الخيار</span>
            <input name="name" required maxLength={128} className={`${input} w-56`} />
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

  return (
    <div className={tableWrap}>
      <table className="w-full text-sm">
        <thead className={tableHead}>
          <tr>
            <th className={th}>اسم الخيار</th>
            <th className={th}>ترتيب الفرز</th>
            <th className={th}>تحرير</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((option) => (
            <tr key={option.id}>
              <td className={`${td} text-ink`} data-label="اسم الخيار">{option.name || "—"}</td>
              <td className={`${td} text-ink-soft`} dir="ltr" data-label="ترتيب الفرز">{option.sortOrder}</td>
              <td className={td} data-label="تحرير">
                <details>
                  <summary className="cursor-pointer text-xs text-brand-700">تحرير</summary>
                  <div className="mt-2 space-y-3">
                    <form action={actions.update} className="flex flex-wrap items-end gap-2">
                      <input type="hidden" name="id" value={option.id} />
                      <label className="space-y-1">
                        <span className={fieldLabel}>اسم الخيار</span>
                        <input name="name" defaultValue={option.name} maxLength={128} className={`${input} w-44`} />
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
                      <label className="space-y-1">
                        <span className={fieldLabel}>ترتيب الفرز</span>
                        <input
                          name="sortOrder"
                          type="number"
                          min={0}
                          defaultValue={option.sortOrder}
                          className={`${input} w-20`}
                          dir="ltr"
                        />
                      </label>
                      <button type="submit" className={btnPrimary}>
                        حفظ
                      </button>
                    </form>

                    <table className="w-full text-sm">
                      <thead>
                        <tr>
                          <th className={`${th} text-xs`}>القيمة</th>
                          <th className={`${th} text-xs`}> </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-line">
                        {option.values.map((value) => (
                          <tr key={value.id}>
                            <td className={td}>
                              <form action={actions.renameValue} className="flex flex-wrap items-center gap-2">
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
                        ))}
                        {option.values.length === 0 ? (
                          <tr>
                            <td className={`${td} text-muted`} colSpan={2}>
                              مفيش قيم في الخيار ده.
                            </td>
                          </tr>
                        ) : null}
                      </tbody>
                    </table>

                    <div className="flex flex-wrap items-end justify-between gap-3">
                      <form action={actions.createValue} className="flex flex-wrap items-end gap-2">
                        <input type="hidden" name="optionId" value={option.id} />
                        <input name="name" required maxLength={128} placeholder="قيمة جديدة" className={`${input} w-44`} />
                        <button type="submit" className="pb-2 text-xs text-brand-700 hover:underline">
                          إضافة قيمة
                        </button>
                      </form>
                      <form action={actions.remove}>
                        <input type="hidden" name="id" value={option.id} />
                        <ConfirmButton label="حذف الخيار" message={`حذف خيار «${option.name}» وكل قيمه؟`} />
                      </form>
                    </div>
                  </div>
                </details>
              </td>
            </tr>
          ))}
          {rows.length === 0 ? (
            <tr>
              <td className={`${td} text-muted`} colSpan={3}>
                مفيش خيارات لسه.
              </td>
            </tr>
          ) : null}
        </tbody>
      </table>
    </div>
  );
}
