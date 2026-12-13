import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import {
  adminCreateLocation,
  adminDeleteLocation,
  adminLocations,
  adminState,
  adminUpdateLocation,
  type LocationInput,
} from "@/lib/api/admin";
import { ApiError } from "@/lib/api/client";
import { ErrorNote, Notice, PageHeader, btnPrimary, btnSecondary, fieldLabel, input, tableHead, tableWrap, td, th } from "../ui";

export const instant = false;

export const metadata: Metadata = { title: "عنوان متجرنا" };

const BACK = "/admin/locations";

function read(formData: FormData): LocationInput {
  const text = (name: string) => String(formData.get(name) ?? "").trim();
  return {
    name: text("name"),
    address: text("address"),
    geocode: text("geocode"),
    telephone: text("telephone"),
    fax: text("fax"),
    image: text("image"),
    open: text("open"),
    comment: text("comment"),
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
 * The store's own locations.
 *
 * The old admin lists them as اسم المتجر · عنوان المتجر and edits eight fields on
 * a second page: address, geocode, telephone, fax, image, opening hours and a
 * note. The same eight sit under each row here.
 */
export default async function Page({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const state = await adminState();
  if (!state) redirect("/admin/login");
  if (!state.signedIn) redirect("/admin/login");
  const { ok, error } = await searchParams;

  async function create(formData: FormData) {
    "use server";
    const values = read(formData);
    if (values.name === "") redirect(`${BACK}?error=${encodeURIComponent("اسم المتجر مطلوب.")}`);
    await run(() => adminCreateLocation(values), BACK);
  }

  async function update(formData: FormData) {
    "use server";
    const id = Number(formData.get("id"));
    if (!Number.isInteger(id)) return;
    await run(() => adminUpdateLocation(id, read(formData)), BACK);
  }

  async function remove(formData: FormData) {
    "use server";
    const id = Number(formData.get("id"));
    if (!Number.isInteger(id)) return;
    await run(() => adminDeleteLocation(id), BACK);
  }

  let rows;
  try {
    ({ rows } = await adminLocations());
  } catch (failure) {
    if (failure instanceof ApiError) {
      return (
        <div className="space-y-6">
          <PageHeader title="عنوان متجرنا" meta="عناوين المتجر، زي ما هي في المتجر القديم." />
          <ErrorNote>{failure.message}</ErrorNote>
        </div>
      );
    }
    throw failure;
  }

  return (
    <div className="space-y-6">
      <PageHeader title="عنوان متجرنا" meta={`${rows.length} عنوان مسجل على المتجر.`} />
      {error ? <ErrorNote>{error}</ErrorNote> : null}
      {ok ? <Notice>تم الحفظ.</Notice> : null}

      <section className="rounded-[var(--radius-card)] border border-line bg-surface p-4">
        <h2 className="mb-3 text-sm font-semibold text-ink">عنوان جديد</h2>
        <form action={create} className="grid gap-3 md:grid-cols-3">
          <label className="space-y-1">
            <span className={fieldLabel}>اسم المتجر</span>
            <input name="name" required maxLength={32} className={input} />
          </label>
          <label className="space-y-1 md:col-span-2">
            <span className={fieldLabel}>عنوان المتجر</span>
            <input name="address" className={input} />
          </label>
          <label className="space-y-1">
            <span className={fieldLabel}>Geocode</span>
            <input name="geocode" maxLength={32} dir="ltr" className={input} />
          </label>
          <label className="space-y-1">
            <span className={fieldLabel}>تلفون</span>
            <input name="telephone" maxLength={32} dir="ltr" className={input} />
          </label>
          <label className="space-y-1">
            <span className={fieldLabel}>فاكس</span>
            <input name="fax" maxLength={32} dir="ltr" className={input} />
          </label>
          <label className="space-y-1">
            <span className={fieldLabel}>صورة</span>
            <input name="image" maxLength={255} dir="ltr" className={input} />
          </label>
          <label className="space-y-1 md:col-span-2">
            <span className={fieldLabel}>أوقات الدوام</span>
            <input name="open" className={input} />
          </label>
          <label className="space-y-1 md:col-span-3">
            <span className={fieldLabel}>ملاحظات</span>
            <input name="comment" className={input} />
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
              <th className={th}>اسم المتجر</th>
              <th className={th}>عنوان المتجر</th>
              <th className={th}>تحرير</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <td className={`${td} font-medium text-ink`} data-label="اسم المتجر">{row.name || "—"}</td>
                <td className={`${td} text-ink-soft`} data-label="عنوان المتجر">{row.address || "—"}</td>
                <td className={td} data-label="تحرير">
                  <details>
                    <summary className="cursor-pointer text-xs text-brand-700">تحرير</summary>
                    <div className="mt-2 space-y-2">
                      <form action={update} className="grid gap-2">
                        <input type="hidden" name="id" value={row.id} />
                        <input name="name" defaultValue={row.name} maxLength={32} className={input} />
                        <input name="address" defaultValue={row.address} className={input} />
                        <div className="flex gap-2">
                          <input name="geocode" defaultValue={row.geocode} maxLength={32} dir="ltr" className={input} />
                          <input name="telephone" defaultValue={row.telephone} maxLength={32} dir="ltr" className={input} />
                          <input name="fax" defaultValue={row.fax} maxLength={32} dir="ltr" className={input} />
                        </div>
                        <input name="image" defaultValue={row.image} maxLength={255} dir="ltr" className={input} />
                        <input name="open" defaultValue={row.open} className={input} />
                        <input name="comment" defaultValue={row.comment} className={input} />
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
