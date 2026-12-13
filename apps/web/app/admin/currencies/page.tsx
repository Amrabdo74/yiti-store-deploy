import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import {
  adminCreateCurrency,
  adminCurrencies,
  adminDeleteCurrency,
  adminState,
  adminUpdateCurrency,
  type CurrencyInput,
} from "@/lib/api/admin";
import { ApiError } from "@/lib/api/client";
import { ErrorNote, Notice, PageHeader, StatusPill, btnPrimary, btnSecondary, fieldLabel, input, tableHead, tableWrap, td, th } from "../ui";

export const instant = false;

export const metadata: Metadata = { title: "العملات" };

const BACK = "/admin/currencies";

function read(formData: FormData): CurrencyInput {
  const text = (name: string) => String(formData.get(name) ?? "").trim();
  return {
    title: text("title"),
    code: text("code").toUpperCase(),
    symbolLeft: text("symbolLeft"),
    symbolRight: text("symbolRight"),
    decimalPlace: text("decimalPlace") || "2",
    value: Number(text("value") || "0"),
    status: formData.get("status") === "on",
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
 * The currencies the store prices in.
 *
 * The old admin's currency editor: title, code, the two symbols, the decimals,
 * the value against the store's default currency, and the last update. The
 * table keeps the old four columns and the editor fields open under each row.
 */
export default async function Page({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const state = await adminState();
  if (!state) redirect("/admin/login");
  if (!state.signedIn) redirect("/admin/login");
  const { ok, error } = await searchParams;

  async function create(formData: FormData) {
    "use server";
    const values = read(formData);
    if (values.title === "" || values.code.length !== 3) {
      redirect(`${BACK}?error=${encodeURIComponent("عنوان العملة وكود من 3 حروف مطلوبين.")}`);
    }
    await run(() => adminCreateCurrency(values), BACK);
  }

  async function update(formData: FormData) {
    "use server";
    const id = Number(formData.get("id"));
    if (!Number.isInteger(id)) return;
    await run(() => adminUpdateCurrency(id, read(formData)), BACK);
  }

  async function remove(formData: FormData) {
    "use server";
    const id = Number(formData.get("id"));
    if (!Number.isInteger(id)) return;
    await run(() => adminDeleteCurrency(id), BACK);
  }

  let rows;
  try {
    ({ rows } = await adminCurrencies());
  } catch (failure) {
    if (failure instanceof ApiError) {
      return (
        <div className="space-y-6">
          <PageHeader title="العملات" meta="العملات اللي المتجر بيسعّر بيها، زي ما هي في المتجر القديم." />
          <ErrorNote>{failure.message}</ErrorNote>
        </div>
      );
    }
    throw failure;
  }

  return (
    <div className="space-y-6">
      <PageHeader title="العملات" meta={`${rows.length} عملة مسجلة على المتجر.`} />
      {error ? <ErrorNote>{error}</ErrorNote> : null}
      {ok ? <Notice>تم الحفظ.</Notice> : null}

      <section className="rounded-[var(--radius-card)] border border-line bg-surface p-4">
        <h2 className="mb-3 text-sm font-semibold text-ink">عملة جديدة</h2>
        <form action={create} className="grid gap-3 md:grid-cols-4">
          <label className="space-y-1">
            <span className={fieldLabel}>عنوان العملة</span>
            <input name="title" required maxLength={32} className={input} />
          </label>
          <label className="space-y-1">
            <span className={fieldLabel}>الرمز</span>
            <input name="code" required maxLength={3} dir="ltr" className={input} />
          </label>
          <label className="space-y-1">
            <span className={fieldLabel}>القيمة مقابل العملة الافتراضية</span>
            <input name="value" type="number" step="0.00000001" min="0" defaultValue="1" dir="ltr" className={input} />
          </label>
          <label className="space-y-1">
            <span className={fieldLabel}>عدد الخانات العشرية</span>
            <input name="decimalPlace" maxLength={1} defaultValue="2" dir="ltr" className={input} />
          </label>
          <label className="space-y-1">
            <span className={fieldLabel}>الرمز على الشمال</span>
            <input name="symbolLeft" maxLength={12} dir="ltr" className={input} />
          </label>
          <label className="space-y-1">
            <span className={fieldLabel}>الرمز على اليمين</span>
            <input name="symbolRight" maxLength={12} dir="ltr" className={input} />
          </label>
          <label className="space-y-1">
            <span className={fieldLabel}>مفعّلة</span>
            <input name="status" type="checkbox" defaultChecked className="mt-2 size-4" />
          </label>
          <div className="md:col-span-4">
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
              <th className={th}>عنوان العملة</th>
              <th className={th}>الرمز</th>
              <th className={th}>القيمة</th>
              <th className={th}>اخر تحديث</th>
              <th className={th}>الحالة</th>
              <th className={th}>تحرير</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <td className={`${td} font-medium text-ink`} data-label="عنوان العملة">{row.title || "—"}</td>
                <td className={td} data-label="الرمز"><span dir="ltr">{row.code || "—"}</span></td>
                <td className={td} data-label="القيمة"><span dir="ltr">{row.value.toFixed(8)}</span></td>
                <td className={`${td} text-ink-soft`} data-label="اخر تحديث">
                  {new Date(row.dateModified).toLocaleDateString("en-GB")}
                </td>
                <td className={td} data-label="الحالة">
                  <StatusPill tone={row.status ? "ok" : "warn"}>{row.status ? "مفعّلة" : "موقوفة"}</StatusPill>
                </td>
                <td className={td} data-label="تحرير">
                  <details>
                    <summary className="cursor-pointer text-xs text-brand-700">تحرير</summary>
                    <div className="mt-2 space-y-2">
                      <form action={update} className="grid gap-2">
                        <input type="hidden" name="id" value={row.id} />
                        <input name="title" defaultValue={row.title} maxLength={32} className={input} />
                        <div className="flex gap-2">
                          <input name="code" defaultValue={row.code} maxLength={3} dir="ltr" className={input} />
                          <input name="value" type="number" step="0.00000001" min="0" defaultValue={row.value} dir="ltr" className={input} />
                          <input name="decimalPlace" defaultValue={row.decimalPlace} maxLength={1} dir="ltr" className={input} />
                        </div>
                        <div className="flex gap-2">
                          <input name="symbolLeft" defaultValue={row.symbolLeft} maxLength={12} dir="ltr" className={input} />
                          <input name="symbolRight" defaultValue={row.symbolRight} maxLength={12} dir="ltr" className={input} />
                        </div>
                        <label className="flex items-center gap-2 text-xs text-ink-soft">
                          <input name="status" type="checkbox" defaultChecked={row.status} className="size-4" />
                          مفعّلة
                        </label>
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
