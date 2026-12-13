import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { Suspense } from "react";
import {
  adminCreateManufacturer,
  adminDeleteManufacturer,
  adminManufacturers,
  adminState,
  adminUpdateManufacturer,
} from "@/lib/api/admin";
import { ApiError } from "@/lib/api/client";
import {
  ErrorNote,
  Notice,
  PageHeader,
  btnPrimary,
  fieldLabel,
  input,
  tableHead,
  tableWrap,
  td,
  th,
  trHover,
} from "../ui";
import { ConfirmButton } from "../users/confirm-button";

export const instant = false;

export const metadata: Metadata = { title: "الماركات" };

/**
 * The brands the catalogue files its products under.
 *
 * A brand that still holds products cannot be removed: the products would be
 * left pointing at nothing, which is how the old store ended up with rows no
 * page could show.
 */
export default async function ManufacturersPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const state = await adminState();
  if (!state) redirect("/admin/login");
  if (!state.signedIn) redirect("/admin/login");
  const { ok, error } = await searchParams;

  async function create(formData: FormData) {
    "use server";
    const name = String(formData.get("name") ?? "").trim();
    const image = String(formData.get("image") ?? "").trim();
    if (name === "") redirect(`/admin/manufacturers?error=${encodeURIComponent("اسم الماركة مطلوب.")}`);
    try {
      await adminCreateManufacturer({ name, image });
    } catch (failure) {
      if (failure instanceof ApiError) {
        redirect(`/admin/manufacturers?error=${encodeURIComponent(failure.message)}`);
      }
      throw failure;
    }
    revalidatePath("/admin/manufacturers");
    redirect("/admin/manufacturers?ok=1");
  }

  async function rename(formData: FormData) {
    "use server";
    const id = Number(formData.get("id"));
    const name = String(formData.get("name") ?? "").trim();
    const image = String(formData.get("image") ?? "").trim();
    if (!Number.isInteger(id) || name === "") return;
    try {
      await adminUpdateManufacturer(id, { name, image });
    } catch (failure) {
      if (failure instanceof ApiError) {
        redirect(`/admin/manufacturers?error=${encodeURIComponent(failure.message)}`);
      }
      throw failure;
    }
    revalidatePath("/admin/manufacturers");
    redirect("/admin/manufacturers?ok=1");
  }

  async function remove(formData: FormData) {
    "use server";
    const id = Number(formData.get("id"));
    if (!Number.isInteger(id)) return;
    try {
      await adminDeleteManufacturer(id);
    } catch (failure) {
      if (failure instanceof ApiError) {
        redirect(`/admin/manufacturers?error=${encodeURIComponent(failure.message)}`);
      }
      throw failure;
    }
    revalidatePath("/admin/manufacturers");
    redirect("/admin/manufacturers?ok=1");
  }

  return (
    <div className="space-y-6">
      <PageHeader title="الماركات" meta="الماركات اللي المنتجات بتتسجّل تحتها، وكل ماركة بكام منتج." />
      {error ? <ErrorNote>{error}</ErrorNote> : null}
      {ok ? <Notice>تم الحفظ.</Notice> : null}

      <section className="rounded-[var(--radius-card)] border border-line bg-surface p-4">
        <h2 className="mb-3 text-sm font-semibold text-ink">ماركة جديدة</h2>
        <form action={create} className="grid gap-3 sm:grid-cols-3">
          <label className="space-y-1">
            <span className={fieldLabel}>الاسم</span>
            <input name="name" required maxLength={64} className={input} />
          </label>
          <label className="space-y-1">
            <span className={fieldLabel}>رابط الصورة (اختياري)</span>
            <input name="image" maxLength={255} className={input} dir="ltr" />
          </label>
          <div className="flex items-end">
            <button type="submit" className={btnPrimary}>
              إضافة
            </button>
          </div>
        </form>
      </section>

      <Suspense fallback={<div className="h-64 animate-pulse rounded-[var(--radius-card)] border border-line bg-surface" />}>
        <Rows rename={rename} remove={remove} />
      </Suspense>
    </div>
  );
}

async function Rows({
  rename,
  remove,
}: {
  rename: (formData: FormData) => Promise<void>;
  remove: (formData: FormData) => Promise<void>;
}) {
  let rows;
  try {
    ({ rows } = await adminManufacturers());
  } catch (failure) {
    if (failure instanceof ApiError) return <ErrorNote>{failure.message}</ErrorNote>;
    throw failure;
  }

  return (
    <div className={tableWrap}>
      <table className="w-full text-sm">
        <thead className={tableHead}>
          <tr>
            <th className={th}>اسم الشركة</th>
            <th className={th}>ترتيب الفرز</th>
            <th className={th}>تحرير</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id} className={trHover}>
              <td className={td} data-label="اسم الشركة">
                <p className="font-medium text-ink">{row.name || "—"}</p>
                <p className="text-xs text-muted">#{row.id}</p>
              </td>
              <td className={`${td} text-ink-soft`} data-label="ترتيب الفرز">{row.sortOrder}</td>
              <td className={td} data-label="تحرير">
                <div className="flex flex-wrap items-center gap-2">
                  <form action={rename} className="flex flex-wrap items-center gap-2">
                    <input type="hidden" name="id" value={row.id} />
                    <input name="name" defaultValue={row.name} maxLength={64} className={`${input} w-48`} />
                    <input
                      name="image"
                      defaultValue={row.image}
                      maxLength={255}
                      placeholder="رابط الصورة"
                      className={`${input} w-56`}
                      dir="ltr"
                    />
                    <button type="submit" className="text-xs text-brand-700 hover:underline">
                      حفظ
                    </button>
                  </form>
                  <form action={remove}>
                    <input type="hidden" name="id" value={row.id} />
                    <ConfirmButton label="حذف" message={`حذف الماركة «${row.name}»؟`} />
                  </form>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
