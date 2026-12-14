import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { Suspense } from "react";
import { adminDeleteDownload, adminDownloads, adminSaveDownload, adminState } from "@/lib/api/admin";
import { ApiError } from "@/lib/api/client";
import {
  ErrorNote,
  Notice,
  PageHeader,
  StatusPill,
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

export const metadata: Metadata = { title: "ملفات التنزيل" };

const BACK = "/admin/downloads";

function fail(failure: unknown): never {
  if (failure instanceof ApiError) redirect(`${BACK}?error=${encodeURIComponent(failure.message)}`);
  throw failure;
}

function size(bytes: number): string {
  if (bytes <= 0) return "—";
  if (bytes < 1024) return `${bytes} بايت`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} ك.ب`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} م.ب`;
}

function when(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toISOString().slice(0, 10);
}

/**
 * The downloadable files, the way the old dashboard keeps them.
 *
 * A file is a row in oc_download with a name per language in
 * oc_download_description; products point at those rows. The bytes are kept in
 * a folder of their own and are only handed out by this dashboard after the
 * session check, so no download has a public address.
 */
export default async function DownloadsPage({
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
    try {
      await adminSaveDownload(formData);
    } catch (failure) {
      fail(failure);
    }
    revalidatePath(BACK);
    redirect(`${BACK}?ok=1`);
  }

  async function update(formData: FormData) {
    "use server";
    const id = Number(formData.get("id"));
    if (!Number.isInteger(id)) return;
    try {
      await adminSaveDownload(formData, id);
    } catch (failure) {
      fail(failure);
    }
    revalidatePath(BACK);
    redirect(`${BACK}?ok=1`);
  }

  async function remove(formData: FormData) {
    "use server";
    const id = Number(formData.get("id"));
    if (!Number.isInteger(id)) return;
    try {
      await adminDeleteDownload(id);
    } catch (failure) {
      fail(failure);
    }
    revalidatePath(BACK);
    redirect(`${BACK}?ok=1`);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="ملفات التنزيل"
        meta="الملفات اللي بتتسلّم مع المنتجات. الملف بيتخزن في مجلد خاص ومحدش يقدر يوصله غير من هنا بعد التحقق."
      />
      {error ? <ErrorNote>{error}</ErrorNote> : null}
      {ok ? <Notice>تم الحفظ.</Notice> : null}

      <section className="rounded-[var(--radius-card)] border border-line bg-surface p-4">
        <h2 className="mb-3 text-sm font-semibold text-ink">إضافة</h2>
        <form action={create} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="space-y-1 lg:col-span-2">
            <span className={fieldLabel}>الملف</span>
            <input type="file" name="file" required className={input} />
          </label>
          <label className="space-y-1">
            <span className={fieldLabel}>الاسم بالعربي</span>
            <input name="nameAr" required maxLength={64} className={input} />
          </label>
          <label className="space-y-1">
            <span className={fieldLabel}>الاسم بالإنجليزي</span>
            <input name="nameEn" required maxLength={64} className={input} dir="ltr" />
          </label>
          <label className="space-y-1">
            <span className={fieldLabel}>اسم الملف اللي بيشوفه العميل (اختياري)</span>
            <input name="mask" required minLength={3} maxLength={128} placeholder="guide.pdf" className={input} dir="ltr" />
          </label>
          <div className="flex items-end">
            <button type="submit" className={btnPrimary}>
              رفع الملف
            </button>
          </div>
        </form>
      </section>

      <Suspense fallback={<div className="h-64 animate-pulse rounded-[var(--radius-card)] border border-line bg-surface" />}>
        <Rows update={update} remove={remove} />
      </Suspense>
    </div>
  );
}

async function Rows({
  update,
  remove,
}: {
  update: (formData: FormData) => Promise<void>;
  remove: (formData: FormData) => Promise<void>;
}) {
  let rows;
  try {
    ({ rows } = await adminDownloads());
  } catch (failure) {
    if (failure instanceof ApiError) return <ErrorNote>{failure.message}</ErrorNote>;
    throw failure;
  }

  if (rows.length === 0) {
    return (
      <div className="rounded-[var(--radius-card)] border border-line bg-surface p-6 text-sm text-muted">
        مفيش ملفات تحميل لسه.
      </div>
    );
  }

  return (
    <div className={tableWrap}>
      <table className="w-full text-sm">
        <thead className={tableHead}>
          <tr>
            <th className={th}>اسم ملف التنزيل</th>
            <th className={th}>تاريخ الاضافة</th>
            <th className={th}>اسم متجر البائع</th>
            <th className={th}>تحرير</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((row) => (
            <tr key={row.id} className={trHover}>
              <td className={td} data-label="اسم ملف التنزيل">
                <p className="font-medium text-ink">{row.name || "—"}</p>
                <p className="text-xs text-muted" dir="ltr">
                  {row.nameEn || "—"} · #{row.id}
                </p>
              </td>
              <td className={`${td} whitespace-nowrap text-xs text-ink-soft`} dir="ltr" data-label="تاريخ الاضافة">
                {when(row.dateAdded)}
              </td>
              <td className={`${td} text-ink-soft`} data-label="اسم متجر البائع">{row.vendorStore || "—"}</td>
              <td className={td} data-label="تحرير">
                <details>
                  <summary className="cursor-pointer text-xs text-brand-700 hover:underline">تحرير</summary>
                  <div className="mt-2 flex flex-col gap-2">
                    <p className="text-xs text-muted" dir="ltr">
                      {row.filename} · {size(row.sizeBytes)}
                    </p>
                    {row.available ? (
                      <StatusPill tone="ok">الملف على السيرفر</StatusPill>
                    ) : (
                      <StatusPill tone="warn">الملف مش على السيرفر</StatusPill>
                    )}
                    <form action={update} className="flex flex-col gap-2">
                      <input type="hidden" name="id" value={row.id} />
                      <p className="text-xs text-muted">اسم متجر البائع: {row.vendorStore || "—"}</p>
                      <label className="space-y-1">
                        <span className={fieldLabel}>اسم ملف التنزيل</span>
                        <input name="nameAr" defaultValue={row.name} maxLength={64} className={input} />
                      </label>
                      <label className="space-y-1">
                        <span className={fieldLabel}>اسم الملف (بالإنجليزي)</span>
                        <input name="nameEn" defaultValue={row.nameEn} maxLength={64} className={input} dir="ltr" />
                      </label>
                      <label className="space-y-1">
                        <span className={fieldLabel}>اسم قناع للملف</span>
                        <input name="mask" defaultValue={row.mask} required minLength={3} maxLength={128} className={input} dir="ltr" />
                      </label>
                      <input type="file" name="file" className={input} aria-label="ملف بديل" />
                      <button type="submit" className="text-xs text-brand-700 hover:underline">
                        حفظ
                      </button>
                    </form>
                    {row.available ? (
                      <a href={`/api/admin-downloads/${row.id}/file`} className="text-xs text-brand-700 hover:underline">
                        تحميل
                      </a>
                    ) : null}
                    <form action={remove}>
                      <input type="hidden" name="id" value={row.id} />
                      <ConfirmButton label="حذف" message={`حذف الملف «${row.name}»؟`} />
                    </form>
                  </div>
                </details>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
