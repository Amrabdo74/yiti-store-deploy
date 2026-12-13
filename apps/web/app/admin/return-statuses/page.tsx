import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import {
  adminCreateReturnStatus,
  adminDeleteReturnStatus,
  adminRenameReturnStatus,
  adminReturnStatuses,
  adminState,
} from "@/lib/api/admin";
import { ApiError } from "@/lib/api/client";
import { ErrorNote, Notice, PageHeader, btnPrimary, btnSecondary, fieldLabel, input, tableHead, tableWrap, td, th } from "../ui";

export const instant = false;

export const metadata: Metadata = { title: "أسباب الإرجاع" };

const BACK = "/admin/return-statuses";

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
 * The statuses a return moves through.
 *
 * The old admin titles this screen «أسباب الإرجاع» and heads its single column
 * «اسم سبب الارجاع» even though the rows are statuses. The labels are copied as
 * the store shows them; the reason list is its own screen next to this one.
 */
export default async function Page({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const state = await adminState();
  if (!state) redirect("/admin/login");
  if (!state.signedIn) redirect("/admin/login");
  const { ok, error } = await searchParams;

  async function create(formData: FormData) {
    "use server";
    const name = String(formData.get("name") ?? "").trim();
    if (name === "") redirect(`${BACK}?error=${encodeURIComponent("الاسم مطلوب.")}`);
    await run(() => adminCreateReturnStatus(name), BACK);
  }

  async function rename(formData: FormData) {
    "use server";
    const id = Number(formData.get("id"));
    const name = String(formData.get("name") ?? "").trim();
    if (!Number.isInteger(id) || name === "") return;
    await run(() => adminRenameReturnStatus(id, name), BACK);
  }

  async function remove(formData: FormData) {
    "use server";
    const id = Number(formData.get("id"));
    if (!Number.isInteger(id)) return;
    await run(() => adminDeleteReturnStatus(id), BACK);
  }

  let rows;
  try {
    rows = await adminReturnStatuses();
  } catch (failure) {
    if (failure instanceof ApiError) {
      return (
        <div className="space-y-6">
          <PageHeader title="أسباب الإرجاع" meta="حالات المرتجع، زي ما هي في المتجر القديم." />
          <ErrorNote>{failure.message}</ErrorNote>
        </div>
      );
    }
    throw failure;
  }

  return (
    <div className="space-y-6">
      <PageHeader title="أسباب الإرجاع" meta="حالات المرتجع، زي ما هي في المتجر القديم." />
      {error ? <ErrorNote>{error}</ErrorNote> : null}
      {ok ? <Notice>تم الحفظ.</Notice> : null}

      <section className="rounded-[var(--radius-card)] border border-line bg-surface p-4">
        <h2 className="mb-3 text-sm font-semibold text-ink">إضافة</h2>
        <form action={create} className="flex flex-wrap items-end gap-3">
          <label className="space-y-1">
            <span className={fieldLabel}>اسم سبب الارجاع</span>
            <input name="name" required maxLength={32} className={`${input} w-64`} />
          </label>
          <button type="submit" className={btnPrimary}>
            إضافة
          </button>
        </form>
      </section>

      <div className={tableWrap}>
        <table className="w-full text-sm">
          <thead className={tableHead}>
            <tr>
              <th className={th}>اسم سبب الارجاع</th>
              <th className={th}>تحرير</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <td className={`${td} font-medium text-ink`} data-label="اسم سبب الارجاع">
                  {row.name || "—"}
                </td>
                <td className={td} data-label="تحرير">
                  <div className="flex flex-wrap items-center gap-2">
                    <form action={rename} className="flex items-center gap-2">
                      <input type="hidden" name="id" value={row.id} />
                      <input name="name" defaultValue={row.name} maxLength={32} className={`${input} w-56`} />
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
                </td>
              </tr>
            ))}
            {rows.length === 0 ? (
              <tr>
                <td className={td} colSpan={2}>
                  مفيش حالات لسه.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}
