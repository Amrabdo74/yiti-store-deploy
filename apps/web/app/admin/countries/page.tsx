import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import {
  adminCountries,
  adminCreateCountry,
  adminDeleteCountry,
  adminState,
  adminUpdateCountry,
  type CountryInput,
} from "@/lib/api/admin";
import { ApiError } from "@/lib/api/client";
import { ErrorNote, Notice, PageHeader, StatusPill, btnPrimary, btnSecondary, fieldLabel, input, tableHead, tableWrap, td, th } from "../ui";

export const instant = false;

export const metadata: Metadata = { title: "الدول" };

const BACK = "/admin/countries";

/** Reads the form the way the old country editor does, one field per column. */
function read(formData: FormData): CountryInput {
  const text = (name: string) => String(formData.get(name) ?? "").trim();
  return {
    name: text("name"),
    isoCode2: text("isoCode2").toUpperCase(),
    isoCode3: text("isoCode3").toUpperCase(),
    addressFormat: text("addressFormat"),
    postcodeRequired: formData.get("postcodeRequired") === "on",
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
 * The countries the store ships to.
 *
 * The old admin's editor is one row per country with both ISO codes and the
 * address format; the table keeps its three columns and the editor fields open
 * under each row instead of on a second page.
 */
export default async function Page({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const state = await adminState();
  if (!state) redirect("/admin/login");
  if (!state.signedIn) redirect("/admin/login");
  const { ok, error } = await searchParams;

  async function create(formData: FormData) {
    "use server";
    const values = read(formData);
    if (values.name === "" || values.isoCode2.length !== 2 || values.isoCode3.length !== 3) {
      redirect(`${BACK}?error=${encodeURIComponent("الاسم وكودي الآيزو مطلوبين (2 و3 حروف).")}`);
    }
    await run(() => adminCreateCountry(values), BACK);
  }

  async function update(formData: FormData) {
    "use server";
    const id = Number(formData.get("id"));
    if (!Number.isInteger(id)) return;
    await run(() => adminUpdateCountry(id, read(formData)), BACK);
  }

  async function remove(formData: FormData) {
    "use server";
    const id = Number(formData.get("id"));
    if (!Number.isInteger(id)) return;
    await run(() => adminDeleteCountry(id), BACK);
  }

  let rows;
  try {
    ({ rows } = await adminCountries());
  } catch (failure) {
    if (failure instanceof ApiError) {
      return (
        <div className="space-y-6">
          <PageHeader title="الدول" meta="الدول اللي المتجر بيوصّل لها، زي ما هي في المتجر القديم." />
          <ErrorNote>{failure.message}</ErrorNote>
        </div>
      );
    }
    throw failure;
  }

  return (
    <div className="space-y-6">
      <PageHeader title="الدول" meta={`${rows.length} دولة مسجلة على المتجر.`} />
      {error ? <ErrorNote>{error}</ErrorNote> : null}
      {ok ? <Notice>تم الحفظ.</Notice> : null}

      <section className="rounded-[var(--radius-card)] border border-line bg-surface p-4">
        <h2 className="mb-3 text-sm font-semibold text-ink">دولة جديدة</h2>
        <form action={create} className="grid gap-3 md:grid-cols-4">
          <label className="space-y-1">
            <span className={fieldLabel}>اسم الدولة</span>
            <input name="name" required maxLength={128} className={input} />
          </label>
          <label className="space-y-1">
            <span className={fieldLabel}>رمز الآيزو - ثنائي</span>
            <input name="isoCode2" required maxLength={2} dir="ltr" className={input} />
          </label>
          <label className="space-y-1">
            <span className={fieldLabel}>رمز الآيزو - ثلاثي</span>
            <input name="isoCode3" required maxLength={3} dir="ltr" className={input} />
          </label>
          <label className="space-y-1">
            <span className={fieldLabel}>الرمز البريدي مطلوب</span>
            <input name="postcodeRequired" type="checkbox" className="mt-2 size-4" />
          </label>
          <label className="space-y-1 md:col-span-3">
            <span className={fieldLabel}>تنسيق العنوان</span>
            <input name="addressFormat" className={input} dir="ltr" />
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
              <th className={th}>اسم الدولة</th>
              <th className={th}>رمز الآيزو - ثنائي</th>
              <th className={th}>رمز الآيزو - ثلاثي</th>
              <th className={th}>مناطق</th>
              <th className={th}>الحالة</th>
              <th className={th}>تحرير</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <td className={`${td} font-medium text-ink`} data-label="اسم الدولة">{row.name || "—"}</td>
                <td className={td} data-label="رمز الآيزو - ثنائي"><span dir="ltr">{row.isoCode2 || "—"}</span></td>
                <td className={td} data-label="رمز الآيزو - ثلاثي"><span dir="ltr">{row.isoCode3 || "—"}</span></td>
                <td className={`${td} text-ink-soft`} data-label="مناطق">{row.zoneCount}</td>
                <td className={td} data-label="الحالة">
                  <StatusPill tone={row.status ? "ok" : "warn"}>{row.status ? "مفعّلة" : "موقوفة"}</StatusPill>
                </td>
                <td className={td} data-label="تحرير">
                  <details>
                    <summary className="cursor-pointer text-xs text-brand-700">تحرير</summary>
                    <div className="mt-2 space-y-2">
                      <form action={update} className="grid gap-2">
                        <input type="hidden" name="id" value={row.id} />
                        <input name="name" defaultValue={row.name} maxLength={128} className={input} />
                        <div className="flex gap-2">
                          <input name="isoCode2" defaultValue={row.isoCode2} maxLength={2} dir="ltr" className={input} />
                          <input name="isoCode3" defaultValue={row.isoCode3} maxLength={3} dir="ltr" className={input} />
                        </div>
                        <input name="addressFormat" defaultValue={row.addressFormat} dir="ltr" className={input} />
                        <label className="flex items-center gap-2 text-xs text-ink-soft">
                          <input name="postcodeRequired" type="checkbox" defaultChecked={row.postcodeRequired} className="size-4" />
                          الرمز البريدي مطلوب
                        </label>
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
