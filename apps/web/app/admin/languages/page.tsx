import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import {
  adminCreateLanguage,
  adminDeleteLanguage,
  adminLanguages,
  adminState,
  adminUpdateLanguage,
  type LanguageInput,
} from "@/lib/api/admin";
import { ApiError } from "@/lib/api/client";
import { ErrorNote, Notice, PageHeader, btnPrimary, btnSecondary, fieldLabel, input, tableHead, tableWrap, td, th } from "../ui";

export const instant = false;

export const metadata: Metadata = { title: "اللغات" };

const BACK = "/admin/languages";

function read(formData: FormData): LanguageInput {
  const text = (name: string) => String(formData.get(name) ?? "").trim();
  return {
    name: text("name"),
    code: text("code"),
    locale: text("locale"),
    image: text("image"),
    directory: text("directory"),
    sortOrder: Number(text("sortOrder") || "0"),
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
 * The languages the store runs in.
 *
 * The old admin's list is اسم اللغة · الرمز · ترتيب الفرز, with the locale, the flag
 * and the translation directory on the editor. A language that products,
 * categories or customers are written in is not removed.
 */
export default async function Page({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const state = await adminState();
  if (!state) redirect("/admin/login");
  if (!state.signedIn) redirect("/admin/login");
  const { ok, error } = await searchParams;

  async function create(formData: FormData) {
    "use server";
    const values = read(formData);
    if (values.name === "" || values.code === "") {
      redirect(`${BACK}?error=${encodeURIComponent("اسم اللغة والرمز مطلوبين.")}`);
    }
    await run(() => adminCreateLanguage(values), BACK);
  }

  async function update(formData: FormData) {
    "use server";
    const id = Number(formData.get("id"));
    if (!Number.isInteger(id)) return;
    await run(() => adminUpdateLanguage(id, read(formData)), BACK);
  }

  async function remove(formData: FormData) {
    "use server";
    const id = Number(formData.get("id"));
    if (!Number.isInteger(id)) return;
    await run(() => adminDeleteLanguage(id), BACK);
  }

  let rows;
  try {
    ({ rows } = await adminLanguages());
  } catch (failure) {
    if (failure instanceof ApiError) {
      return (
        <div className="space-y-6">
          <PageHeader title="اللغات" meta="لغات المتجر، زي ما هي في المتجر القديم." />
          <ErrorNote>{failure.message}</ErrorNote>
        </div>
      );
    }
    throw failure;
  }

  return (
    <div className="space-y-6">
      <PageHeader title="اللغات" meta={`${rows.length} لغة مسجلة على المتجر.`} />
      {error ? <ErrorNote>{error}</ErrorNote> : null}
      {ok ? <Notice>تم الحفظ.</Notice> : null}

      <section className="rounded-[var(--radius-card)] border border-line bg-surface p-4">
        <h2 className="mb-3 text-sm font-semibold text-ink">لغة جديدة</h2>
        <form action={create} className="grid gap-3 md:grid-cols-3">
          <label className="space-y-1">
            <span className={fieldLabel}>اسم اللغة</span>
            <input name="name" required maxLength={32} className={input} />
          </label>
          <label className="space-y-1">
            <span className={fieldLabel}>الرمز</span>
            <input name="code" required maxLength={5} dir="ltr" className={input} />
          </label>
          <label className="space-y-1">
            <span className={fieldLabel}>ترتيب الفرز</span>
            <input name="sortOrder" type="number" min="0" defaultValue="0" dir="ltr" className={input} />
          </label>
          <label className="space-y-1">
            <span className={fieldLabel}>اللوكال</span>
            <input name="locale" maxLength={255} dir="ltr" className={input} />
          </label>
          <label className="space-y-1">
            <span className={fieldLabel}>صورة العلم</span>
            <input name="image" maxLength={64} dir="ltr" className={input} />
          </label>
          <label className="space-y-1">
            <span className={fieldLabel}>مجلد الترجمة</span>
            <input name="directory" maxLength={32} dir="ltr" className={input} />
          </label>
          <label className="space-y-1">
            <span className={fieldLabel}>مفعّلة</span>
            <input name="status" type="checkbox" defaultChecked className="mt-2 size-4" />
          </label>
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
              <th className={th}>اسم اللغة</th>
              <th className={th}>الرمز</th>
              <th className={th}>ترتيب الفرز</th>
              <th className={th}>تحرير</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <td className={`${td} font-medium text-ink`} data-label="اسم اللغة">
                  {row.name || "—"}
                  {row.isStore ? <span className="ms-2 text-xs text-muted">(الافتراضي)</span> : null}
                </td>
                <td className={td} data-label="الرمز"><span dir="ltr">{row.code || "—"}</span></td>
                <td className={td} data-label="ترتيب الفرز">{row.sortOrder}</td>
                <td className={td} data-label="تحرير">
                  <details>
                    <summary className="cursor-pointer text-xs text-brand-700">تحرير</summary>
                    <div className="mt-2 space-y-2">
                      <form action={update} className="grid gap-2">
                        <input type="hidden" name="id" value={row.id} />
                        <input name="name" defaultValue={row.name} maxLength={32} className={input} />
                        <div className="flex gap-2">
                          <input name="code" defaultValue={row.code} maxLength={5} dir="ltr" className={input} />
                          <input name="sortOrder" type="number" min="0" defaultValue={row.sortOrder} dir="ltr" className={input} />
                        </div>
                        <input name="locale" defaultValue={row.locale} maxLength={255} dir="ltr" className={input} />
                        <div className="flex gap-2">
                          <input name="image" defaultValue={row.image} maxLength={64} dir="ltr" className={input} />
                          <input name="directory" defaultValue={row.directory} maxLength={32} dir="ltr" className={input} />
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
