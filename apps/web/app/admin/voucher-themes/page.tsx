import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import {
  adminCreateVoucherTheme,
  adminDeleteVoucherTheme,
  adminState,
  adminUpdateVoucherTheme,
  adminVoucherThemes,
  type VoucherThemeInput,
} from "@/lib/api/admin";
import { ApiError } from "@/lib/api/client";
import { ErrorNote, Notice, PageHeader, btnPrimary, btnSecondary, fieldLabel, input, tableHead, tableWrap, td, th } from "../ui";

export const instant = false;

export const metadata: Metadata = { title: "قالب القسيمة" };

const BACK = "/admin/voucher-themes";

function read(formData: FormData): VoucherThemeInput {
  const text = (name: string) => String(formData.get(name) ?? "").trim();
  return { name: text("name"), image: text("image") };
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
 * The voucher designs.
 *
 * The old admin's list is اسم قالب القسيمة · تحرير, and its editor is two fields:
 * the name (written for every language the store runs) and the image.
 */
export default async function Page({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const state = await adminState();
  if (!state) redirect("/admin/login");
  if (!state.signedIn) redirect("/admin/login");
  const { ok, error } = await searchParams;

  async function create(formData: FormData) {
    "use server";
    const values = read(formData);
    if (values.name === "") redirect(`${BACK}?error=${encodeURIComponent("اسم القالب مطلوب.")}`);
    await run(() => adminCreateVoucherTheme(values), BACK);
  }

  async function update(formData: FormData) {
    "use server";
    const id = Number(formData.get("id"));
    if (!Number.isInteger(id)) return;
    await run(() => adminUpdateVoucherTheme(id, read(formData)), BACK);
  }

  async function remove(formData: FormData) {
    "use server";
    const id = Number(formData.get("id"));
    if (!Number.isInteger(id)) return;
    await run(() => adminDeleteVoucherTheme(id), BACK);
  }

  let rows;
  try {
    ({ rows } = await adminVoucherThemes());
  } catch (failure) {
    if (failure instanceof ApiError) {
      return (
        <div className="space-y-6">
          <PageHeader title="قالب القسيمة" meta="قوالب كروت الهدايا، زي ما هي في المتجر القديم." />
          <ErrorNote>{failure.message}</ErrorNote>
        </div>
      );
    }
    throw failure;
  }

  return (
    <div className="space-y-6">
      <PageHeader title="قالب القسيمة" meta={`${rows.length} قالب مسجل على المتجر.`} />
      {error ? <ErrorNote>{error}</ErrorNote> : null}
      {ok ? <Notice>تم الحفظ.</Notice> : null}

      <section className="rounded-[var(--radius-card)] border border-line bg-surface p-4">
        <h2 className="mb-3 text-sm font-semibold text-ink">قالب جديد</h2>
        <form action={create} className="grid gap-3 md:grid-cols-3">
          <label className="space-y-1">
            <span className={fieldLabel}>اسم قالب القسيمة</span>
            <input name="name" required maxLength={32} className={input} />
          </label>
          <label className="space-y-1 md:col-span-2">
            <span className={fieldLabel}>صورة</span>
            <input name="image" maxLength={255} dir="ltr" className={input} />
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
              <th className={th}>اسم قالب القسيمة</th>
              <th className={th}>تحرير</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <td className={`${td} font-medium text-ink`} data-label="اسم قالب القسيمة">{row.name || "—"}</td>
                <td className={td} data-label="تحرير">
                  <details>
                    <summary className="cursor-pointer text-xs text-brand-700">تحرير</summary>
                    <div className="mt-2 space-y-2">
                      <form action={update} className="grid gap-2">
                        <input type="hidden" name="id" value={row.id} />
                        <input name="name" defaultValue={row.name} maxLength={32} className={input} />
                        <input name="image" defaultValue={row.image} maxLength={255} dir="ltr" className={input} />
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
