import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import {
  adminCreateMarketing,
  adminDeleteMarketing,
  adminMarketing,
  adminState,
  adminUpdateMarketing,
  type MarketingInput,
} from "@/lib/api/admin";
import { ApiError } from "@/lib/api/client";
import { ErrorNote, Notice, PageHeader, btnPrimary, btnSecondary, fieldLabel, input, tableHead, tableWrap, td, th } from "../ui";

export const instant = false;

export const metadata: Metadata = { title: "تتبع نظام التسويق" };

const BACK = "/admin/marketing";

function read(formData: FormData): MarketingInput {
  const text = (name: string) => String(formData.get(name) ?? "").trim();
  return { name: text("name"), description: text("description"), code: text("code") };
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
 * The marketing campaigns the store tracks.
 *
 * The old admin lists اسم الحملة · الشفرة · النقرات · الطلبات · تاريخ البداية. The
 * editor writes the name, a description and the tracking code; the click and
 * order counts are what the storefront recorded and are shown read-only.
 */
export default async function Page({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const state = await adminState();
  if (!state) redirect("/admin/login");
  if (!state.signedIn) redirect("/admin/login");
  const { ok, error } = await searchParams;

  async function create(formData: FormData) {
    "use server";
    const values = read(formData);
    if (values.name === "") redirect(`${BACK}?error=${encodeURIComponent("اسم الحملة مطلوب.")}`);
    await run(() => adminCreateMarketing(values), BACK);
  }

  async function update(formData: FormData) {
    "use server";
    const id = Number(formData.get("id"));
    if (!Number.isInteger(id)) return;
    await run(() => adminUpdateMarketing(id, read(formData)), BACK);
  }

  async function remove(formData: FormData) {
    "use server";
    const id = Number(formData.get("id"));
    if (!Number.isInteger(id)) return;
    await run(() => adminDeleteMarketing(id), BACK);
  }

  let rows;
  try {
    ({ rows } = await adminMarketing());
  } catch (failure) {
    if (failure instanceof ApiError) {
      return (
        <div className="space-y-6">
          <PageHeader title="تتبع نظام التسويق" meta="حملات التسويق وأكوادها، زي ما هي في المتجر القديم." />
          <ErrorNote>{failure.message}</ErrorNote>
        </div>
      );
    }
    throw failure;
  }

  return (
    <div className="space-y-6">
      <PageHeader title="تتبع نظام التسويق" meta={`${rows.length} حملة مسجلة على المتجر.`} />
      {error ? <ErrorNote>{error}</ErrorNote> : null}
      {ok ? <Notice>تم الحفظ.</Notice> : null}

      <section className="rounded-[var(--radius-card)] border border-line bg-surface p-4">
        <h2 className="mb-3 text-sm font-semibold text-ink">حملة جديدة</h2>
        <form action={create} className="grid gap-3 md:grid-cols-3">
          <label className="space-y-1">
            <span className={fieldLabel}>اسم الحملة</span>
            <input name="name" required maxLength={32} className={input} />
          </label>
          <label className="space-y-1">
            <span className={fieldLabel}>الشفرة</span>
            <input name="code" maxLength={64} dir="ltr" className={input} />
          </label>
          <label className="space-y-1">
            <span className={fieldLabel}>الوصف</span>
            <input name="description" className={input} />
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
              <th className={th}>اسم الحملة</th>
              <th className={th}>الشفرة</th>
              <th className={th}>النقرات</th>
              <th className={th}>الطلبات</th>
              <th className={th}>تاريخ البداية</th>
              <th className={th}>تحرير</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <td className={`${td} font-medium text-ink`} data-label="اسم الحملة">{row.name || "—"}</td>
                <td className={td} data-label="الشفرة"><span dir="ltr">{row.code || "—"}</span></td>
                <td className={td} data-label="النقرات">{row.clicks}</td>
                <td className={td} data-label="الطلبات">{row.orderCount}</td>
                <td className={`${td} text-ink-soft`} data-label="تاريخ البداية">
                  {new Date(row.dateAdded).toLocaleDateString("en-GB")}
                </td>
                <td className={td} data-label="تحرير">
                  <details>
                    <summary className="cursor-pointer text-xs text-brand-700">تحرير</summary>
                    <div className="mt-2 space-y-2">
                      <form action={update} className="grid gap-2">
                        <input type="hidden" name="id" value={row.id} />
                        <input name="name" defaultValue={row.name} maxLength={32} className={input} />
                        <input name="code" defaultValue={row.code} maxLength={64} dir="ltr" className={input} />
                        <input name="description" defaultValue={row.description} className={input} />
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
