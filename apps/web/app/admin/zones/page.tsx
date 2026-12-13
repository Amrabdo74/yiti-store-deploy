import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import {
  adminCountries,
  adminCreateZone,
  adminDeleteZone,
  adminState,
  adminUpdateZone,
  adminZones,
  type ZoneInput,
} from "@/lib/api/admin";
import { ApiError } from "@/lib/api/client";
import { ErrorNote, Notice, PageHeader, StatusPill, btnPrimary, btnSecondary, fieldLabel, input, tableHead, tableWrap, td, th } from "../ui";

export const instant = false;

export const metadata: Metadata = { title: "المناطق" };

const BACK = "/admin/zones";

function read(formData: FormData): ZoneInput {
  const text = (name: string) => String(formData.get(name) ?? "").trim();
  return {
    name: text("name"),
    code: text("code"),
    countryId: Number(text("countryId")),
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
 * The regions inside each country.
 *
 * The old admin's list is الدولة · اسم المنطقة · رمز المنطقة, with the editor on
 * a second page; here the editor fields open under the row. A zone that an
 * address still uses is not removed.
 */
export default async function Page({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const state = await adminState();
  if (!state) redirect("/admin/login");
  if (!state.signedIn) redirect("/admin/login");
  const { ok, error } = await searchParams;

  async function create(formData: FormData) {
    "use server";
    const values = read(formData);
    if (values.name === "" || !Number.isInteger(values.countryId) || values.countryId <= 0) {
      redirect(`${BACK}?error=${encodeURIComponent("اسم المنطقة والدولة مطلوبين.")}`);
    }
    await run(() => adminCreateZone(values), BACK);
  }

  async function update(formData: FormData) {
    "use server";
    const id = Number(formData.get("id"));
    if (!Number.isInteger(id)) return;
    await run(() => adminUpdateZone(id, read(formData)), BACK);
  }

  async function remove(formData: FormData) {
    "use server";
    const id = Number(formData.get("id"));
    if (!Number.isInteger(id)) return;
    await run(() => adminDeleteZone(id), BACK);
  }

  let rows;
  let countries;
  try {
    const [zoneResult, countryResult] = await Promise.all([adminZones(), adminCountries()]);
    rows = zoneResult.rows;
    countries = countryResult.rows;
  } catch (failure) {
    if (failure instanceof ApiError) {
      return (
        <div className="space-y-6">
          <PageHeader title="المناطق" meta="مناطق كل دولة، زي ما هي في المتجر القديم." />
          <ErrorNote>{failure.message}</ErrorNote>
        </div>
      );
    }
    throw failure;
  }

  return (
    <div className="space-y-6">
      <PageHeader title="المناطق" meta={`${rows.length} منطقة مسجلة على المتجر.`} />
      {error ? <ErrorNote>{error}</ErrorNote> : null}
      {ok ? <Notice>تم الحفظ.</Notice> : null}

      <section className="rounded-[var(--radius-card)] border border-line bg-surface p-4">
        <h2 className="mb-3 text-sm font-semibold text-ink">منطقة جديدة</h2>
        <form action={create} className="grid gap-3 md:grid-cols-4">
          <label className="space-y-1">
            <span className={fieldLabel}>الدولة</span>
            <select name="countryId" required className={input} defaultValue="">
              <option value="" disabled>
                اختر دولة
              </option>
              {countries.map((country) => (
                <option key={country.id} value={country.id}>
                  {country.name}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1">
            <span className={fieldLabel}>اسم المنطقة</span>
            <input name="name" required maxLength={128} className={input} />
          </label>
          <label className="space-y-1">
            <span className={fieldLabel}>رمز المنطقة</span>
            <input name="code" maxLength={32} dir="ltr" className={input} />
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
              <th className={th}>الدولة</th>
              <th className={th}>اسم المنطقة</th>
              <th className={th}>رمز المنطقة</th>
              <th className={th}>الحالة</th>
              <th className={th}>تحرير</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <td className={`${td} text-ink-soft`} data-label="الدولة">{row.countryName || "—"}</td>
                <td className={`${td} font-medium text-ink`} data-label="اسم المنطقة">{row.name || "—"}</td>
                <td className={td} data-label="رمز المنطقة"><span dir="ltr">{row.code || "—"}</span></td>
                <td className={td} data-label="الحالة">
                  <StatusPill tone={row.status ? "ok" : "warn"}>{row.status ? "مفعّلة" : "موقوفة"}</StatusPill>
                </td>
                <td className={td} data-label="تحرير">
                  <details>
                    <summary className="cursor-pointer text-xs text-brand-700">تحرير</summary>
                    <div className="mt-2 space-y-2">
                      <form action={update} className="grid gap-2">
                        <input type="hidden" name="id" value={row.id} />
                        <select name="countryId" defaultValue={String(row.countryId)} className={input}>
                          {countries.map((country) => (
                            <option key={country.id} value={country.id}>
                              {country.name}
                            </option>
                          ))}
                        </select>
                        <input name="name" defaultValue={row.name} maxLength={128} className={input} />
                        <input name="code" defaultValue={row.code} maxLength={32} dir="ltr" className={input} />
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
