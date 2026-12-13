import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import {
  adminCreateCustomField,
  adminCustomerGroups,
  adminCustomFields,
  adminDeleteCustomField,
  adminState,
  adminUpdateCustomField,
  type CustomFieldInput,
} from "@/lib/api/admin";
import { ApiError } from "@/lib/api/client";
import { ErrorNote, Notice, PageHeader, btnPrimary, btnSecondary, fieldLabel, input, tableHead, tableWrap, td, th } from "../ui";

export const instant = false;

export const metadata: Metadata = { title: "حقول مخصصة" };

const BACK = "/admin/custom-fields";

/** The old editor's own labels, in its own order. */
const LOCATIONS = [
  { value: "account", label: "الحساب" },
  { value: "address", label: "العنوان" },
  { value: "affiliate", label: "نظام العمولة" },
];

const TYPES = [
  { value: "select", label: "قائمة منسدلة" },
  { value: "radio", label: "راديو" },
  { value: "checkbox", label: "تحديد" },
  { value: "text", label: "نص" },
  { value: "textarea", label: "حقل نصي" },
  { value: "file", label: "ملف" },
  { value: "date", label: "تاريخ" },
  { value: "time", label: "وقت" },
  { value: "datetime", label: "التاريخ والوقت" },
];

const MULTI = new Set(["select", "radio", "checkbox"]);

function labelFor(list: { value: string; label: string }[], value: string): string {
  return list.find((entry) => entry.value === value)?.label ?? value;
}

function read(formData: FormData): CustomFieldInput {
  const text = (name: string) => String(formData.get(name) ?? "").trim();
  const groups = formData.getAll("requiredFor").map((value) => Number(value)).filter((id) => Number.isInteger(id) && id > 0);
  return {
    name: text("name"),
    location: text("location"),
    type: text("type"),
    validation: text("validation"),
    sortOrder: Number(text("sortOrder") || "0"),
    status: formData.get("status") === "on",
    values: String(formData.get("values") ?? "")
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean),
    requiredFor: groups.map((customerGroupId) => ({ customerGroupId, required: true })),
  };
}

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
 * The extra customer fields.
 *
 * The old list is اسم الخيار · الموقع · النوع · ترتيب الفرز, and the editor carries
 * the name, where the field shows, its type, the choices for a list field, the
 * validation rule, which customer groups must fill it, its status and order.
 */
export default async function Page({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const state = await adminState();
  if (!state) redirect("/admin/login");
  if (!state.signedIn) redirect("/admin/login");
  const { ok, error } = await searchParams;

  async function create(formData: FormData) {
    "use server";
    const values = read(formData);
    if (values.name === "") redirect(`${BACK}?error=${encodeURIComponent("اسم الخيار مطلوب.")}`);
    await run(() => adminCreateCustomField(values), BACK);
  }

  async function update(formData: FormData) {
    "use server";
    const id = Number(formData.get("id"));
    if (!Number.isInteger(id)) return;
    await run(() => adminUpdateCustomField(id, read(formData)), BACK);
  }

  async function remove(formData: FormData) {
    "use server";
    const id = Number(formData.get("id"));
    if (!Number.isInteger(id)) return;
    await run(() => adminDeleteCustomField(id), BACK);
  }

  let rows;
  let groups;
  try {
    const [fieldResult, groupResult] = await Promise.all([adminCustomFields(), adminCustomerGroups()]);
    rows = fieldResult.rows;
    groups = Array.isArray(groupResult) ? groupResult : groupResult.rows;
  } catch (failure) {
    if (failure instanceof ApiError) {
      return (
        <div className="space-y-6">
          <PageHeader title="حقول مخصصة" meta="حقول إضافية على حساب العميل وعنوانه، زي ما هي في المتجر القديم." />
          <ErrorNote>{failure.message}</ErrorNote>
        </div>
      );
    }
    throw failure;
  }

  return (
    <div className="space-y-6">
      <PageHeader title="حقول مخصصة" meta={`${rows.length} حقل مسجل على المتجر.`} />
      {error ? <ErrorNote>{error}</ErrorNote> : null}
      {ok ? <Notice>تم الحفظ.</Notice> : null}

      <section className="rounded-[var(--radius-card)] border border-line bg-surface p-4">
        <h2 className="mb-3 text-sm font-semibold text-ink">حقل جديد</h2>
        <form action={create} className="grid gap-3 md:grid-cols-3">
          <label className="space-y-1">
            <span className={fieldLabel}>اسم الخيار</span>
            <input name="name" required maxLength={128} className={input} />
          </label>
          <label className="space-y-1">
            <span className={fieldLabel}>الموقع</span>
            <select name="location" className={input} defaultValue="account">
              {LOCATIONS.map((entry) => (
                <option key={entry.value} value={entry.value}>
                  {entry.label}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1">
            <span className={fieldLabel}>النوع</span>
            <select name="type" className={input} defaultValue="text">
              {TYPES.map((entry) => (
                <option key={entry.value} value={entry.value}>
                  {entry.label}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1">
            <span className={fieldLabel}>التحقق</span>
            <input name="validation" maxLength={255} dir="ltr" className={input} />
          </label>
          <label className="space-y-1">
            <span className={fieldLabel}>ترتيب الفرز</span>
            <input name="sortOrder" type="number" min="0" defaultValue="0" dir="ltr" className={input} />
          </label>
          <label className="space-y-1">
            <span className={fieldLabel}>مفعّل</span>
            <input name="status" type="checkbox" defaultChecked className="mt-2 size-4" />
          </label>
          <label className="space-y-1 md:col-span-2">
            <span className={fieldLabel}>القيمة (سطر لكل اختيار، للقوائم فقط)</span>
            <textarea name="values" rows={3} className={input} />
          </label>
          <fieldset className="space-y-1">
            <legend className={fieldLabel}>مطلوب لمجموعة العميل</legend>
            {groups.map((group) => (
              <label key={group.id} className="flex items-center gap-2 text-xs text-ink-soft">
                <input type="checkbox" name="requiredFor" value={group.id} className="size-4" />
                {group.name}
              </label>
            ))}
          </fieldset>
          <div className="md:col-span-3">
            <button type="submit" className={btnPrimary}>
              إضافة
            </button>
          </div>
        </form>
      </section>

      <div className={tableWrap}>
        <table className="w-full text-sm">
          <thead className={tableHead}>
            <tr>
              <th className={th}>اسم الخيار</th>
              <th className={th}>الموقع</th>
              <th className={th}>النوع</th>
              <th className={th}>ترتيب الفرز</th>
              <th className={th}>تحرير</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <td className={`${td} font-medium text-ink`} data-label="اسم الخيار">{row.name || "—"}</td>
                <td className={`${td} text-ink-soft`} data-label="الموقع">{labelFor(LOCATIONS, row.location)}</td>
                <td className={`${td} text-ink-soft`} data-label="النوع">{labelFor(TYPES, row.type)}</td>
                <td className={td} data-label="ترتيب الفرز">{row.sortOrder}</td>
                <td className={td} data-label="تحرير">
                  <details>
                    <summary className="cursor-pointer text-xs text-brand-700">تحرير</summary>
                    <div className="mt-2 space-y-2">
                      <form action={update} className="grid gap-2">
                        <input type="hidden" name="id" value={row.id} />
                        <input name="name" defaultValue={row.name} maxLength={128} className={input} />
                        <div className="flex gap-2">
                          <select name="location" defaultValue={row.location} className={input}>
                            {[...LOCATIONS, ...(LOCATIONS.some((l) => l.value === row.location) ? [] : [{ value: row.location, label: row.location }])].map((entry) => (
                              <option key={entry.value} value={entry.value}>
                                {entry.label}
                              </option>
                            ))}
                          </select>
                          <select name="type" defaultValue={row.type} className={input}>
                            {[...TYPES, ...(TYPES.some((t) => t.value === row.type) ? [] : [{ value: row.type, label: row.type }])].map((entry) => (
                              <option key={entry.value} value={entry.value}>
                                {entry.label}
                              </option>
                            ))}
                          </select>
                        </div>
                        <input name="validation" defaultValue={row.validation} maxLength={255} dir="ltr" className={input} />
                        <div className="flex gap-2">
                          <input name="sortOrder" type="number" min="0" defaultValue={row.sortOrder} dir="ltr" className={input} />
                          <label className="flex items-center gap-2 text-xs text-ink-soft">
                            <input name="status" type="checkbox" defaultChecked={row.status} className="size-4" />
                            مفعّل
                          </label>
                        </div>
                        <textarea name="values" rows={3} defaultValue={row.values.join("\n")} className={input} />
                        <fieldset className="space-y-1">
                          <legend className={fieldLabel}>مطلوب لمجموعة العميل</legend>
                          {groups.map((group) => (
                            <label key={group.id} className="flex items-center gap-2 text-xs text-ink-soft">
                              <input
                                type="checkbox"
                                name="requiredFor"
                                value={group.id}
                                defaultChecked={row.requiredFor.some((entry) => entry.customerGroupId === group.id && entry.required)}
                                className="size-4"
                              />
                              {group.name}
                            </label>
                          ))}
                        </fieldset>
                        <button type="submit" className={btnSecondary}>
                          حفظ
                        </button>
                      </form>
                      <form action={remove}>
                        <input type="hidden" name="id" value={row.id} />
                        <button type="submit" className={btnSecondary}>
                          حذف
                        </button>
                      </form>
                    </div>
                  </details>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
