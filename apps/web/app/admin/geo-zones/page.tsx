import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import {
  adminCountries,
  adminCreateGeoZone,
  adminDeleteGeoZone,
  adminGeoZones,
  adminState,
  adminUpdateGeoZone,
  adminZones,
  type GeoZoneInput,
} from "@/lib/api/admin";
import { ApiError } from "@/lib/api/client";
import { ErrorNote, Notice, PageHeader, btnPrimary, btnSecondary, fieldLabel, input, tableHead, tableWrap, td, th } from "../ui";

export const instant = false;

export const metadata: Metadata = { title: "المناطق الجغرافية" };

const BACK = "/admin/geo-zones";

/** A ticked option carries "countryId:zoneId"; zone 0 means the whole country. */
function read(formData: FormData): GeoZoneInput {
  const text = (name: string) => String(formData.get(name) ?? "").trim();
  const members = formData
    .getAll("members")
    .map((value) => String(value).split(":"))
    .filter((parts) => parts.length === 2)
    .map((parts) => ({ countryId: Number(parts[0]), zoneId: Number(parts[1]) }))
    .filter((member) => Number.isInteger(member.countryId) && Number.isInteger(member.zoneId));
  return { name: text("name"), description: text("description"), members };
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
 * The shipping zones the store prices against.
 *
 * The old admin's list is المناطق الجغرافية · الوصف, and its editor groups the
 * countries with their regions. The same grouped list sits inside each row's
 * editor here, so the membership is saved with the name in one go.
 */
export default async function Page({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const state = await adminState();
  if (!state) redirect("/admin/login");
  if (!state.signedIn) redirect("/admin/login");
  const { ok, error } = await searchParams;

  async function create(formData: FormData) {
    "use server";
    const values = read(formData);
    if (values.name === "") redirect(`${BACK}?error=${encodeURIComponent("اسم المنطقة الجغرافية مطلوب.")}`);
    await run(() => adminCreateGeoZone(values), BACK);
  }

  async function update(formData: FormData) {
    "use server";
    const id = Number(formData.get("id"));
    if (!Number.isInteger(id)) return;
    await run(() => adminUpdateGeoZone(id, read(formData)), BACK);
  }

  async function remove(formData: FormData) {
    "use server";
    const id = Number(formData.get("id"));
    if (!Number.isInteger(id)) return;
    await run(() => adminDeleteGeoZone(id), BACK);
  }

  let rows;
  let countries;
  let zones;
  try {
    const [geo, countryResult, zoneResult] = await Promise.all([adminGeoZones(), adminCountries(), adminZones()]);
    rows = geo.rows;
    countries = countryResult.rows;
    zones = zoneResult.rows;
  } catch (failure) {
    if (failure instanceof ApiError) {
      return (
        <div className="space-y-6">
          <PageHeader title="المناطق الجغرافية" meta="مناطق الشحن اللي المتجر بيسعّر عليها، زي ما هي في المتجر القديم." />
          <ErrorNote>{failure.message}</ErrorNote>
        </div>
      );
    }
    throw failure;
  }

  const byCountry = new Map<number, { id: number; name: string }[]>();
  for (const zone of zones) {
    const list = byCountry.get(zone.countryId) ?? [];
    list.push({ id: zone.id, name: zone.name });
    byCountry.set(zone.countryId, list);
  }

  return (
    <div className="space-y-6">
      <PageHeader title="المناطق الجغرافية" meta={`${rows.length} منطقة جغرافية مسجلة على المتجر.`} />
      {error ? <ErrorNote>{error}</ErrorNote> : null}
      {ok ? <Notice>تم الحفظ.</Notice> : null}

      <section className="rounded-[var(--radius-card)] border border-line bg-surface p-4">
        <h2 className="mb-3 text-sm font-semibold text-ink">منطقة جغرافية جديدة</h2>
        <form action={create} className="grid gap-3 md:grid-cols-2">
          <label className="space-y-1">
            <span className={fieldLabel}>المناطق الجغرافية</span>
            <input name="name" required maxLength={32} className={input} />
          </label>
          <label className="space-y-1">
            <span className={fieldLabel}>الوصف</span>
            <input name="description" maxLength={255} className={input} />
          </label>
          <label className="space-y-1 md:col-span-2">
            <span className={fieldLabel}>المناطق المشمولة (اختار بالضغط مع Ctrl)</span>
            <select name="members" multiple size={8} className={`${input} h-auto`}>
              {countries.map((country) => (
                <optgroup key={country.id} label={country.name}>
                  <option value={`${country.id}:0`}>كل الدولة</option>
                  {(byCountry.get(country.id) ?? []).map((zone) => (
                    <option key={`${country.id}:${zone.id}`} value={`${country.id}:${zone.id}`}>
                      {zone.name}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </label>
          <div className="md:col-span-2">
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
              <th className={th}>المناطق الجغرافية</th>
              <th className={th}>الوصف</th>
              <th className={th}>تحرير</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <td className={`${td} font-medium text-ink`} data-label="المناطق الجغرافية">{row.name || "—"}</td>
                <td className={`${td} text-ink-soft`} data-label="الوصف">{row.description || "—"}</td>
                <td className={td} data-label="تحرير">
                  <details>
                    <summary className="cursor-pointer text-xs text-brand-700">تحرير</summary>
                    <div className="mt-2 space-y-2">
                      <form action={update} className="grid gap-2">
                        <input type="hidden" name="id" value={row.id} />
                        <input name="name" defaultValue={row.name} maxLength={32} className={input} />
                        <input name="description" defaultValue={row.description} maxLength={255} className={input} />
                        <select name="members" multiple size={8} className={`${input} h-auto`} defaultValue={row.members.map((m) => `${m.countryId}:${m.zoneId}`)}>
                          {countries.map((country) => (
                            <optgroup key={country.id} label={country.name}>
                              <option value={`${country.id}:0`}>كل الدولة</option>
                              {(byCountry.get(country.id) ?? []).map((zone) => (
                                <option key={`${country.id}:${zone.id}`} value={`${country.id}:${zone.id}`}>
                                  {zone.name}
                                </option>
                              ))}
                            </optgroup>
                          ))}
                        </select>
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
