import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { Suspense } from "react";
import {
  adminCreateSeoUrl,
  adminDeleteSeoUrl,
  adminSeoUrls,
  adminState,
  adminUpdateSeoUrl,
} from "@/lib/api/admin";
import { ApiError } from "@/lib/api/client";
import { getLanguages } from "@/lib/api/languages";
import { ErrorNote, Notice, PageHeader, btnPrimary, fieldLabel, input, tableHead, tableWrap, td, th } from "../ui";
import { ConfirmButton } from "../users/confirm-button";

export const instant = false;

export const metadata: Metadata = { title: "روابط SEO" };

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
 * The readable keywords that stand in for a query.
 *
 * A row says "this path means this page": the keyword is what a shopper sees,
 * the query is the page it resolves to. A keyword already used in the same
 * language is refused, because two rows would answer the same path.
 */
export default async function SeoUrlsPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const state = await adminState();
  if (!state) redirect("/admin/login");
  if (!state.signedIn) redirect("/admin/login");
  const { ok, error } = await searchParams;
  // The store's own languages, so a keyword is filed under a name and not a number.
  const languages = await getLanguages().catch(() => []);

  async function create(formData: FormData) {
    "use server";
    const keyword = String(formData.get("keyword") ?? "").trim();
    const query = String(formData.get("query") ?? "").trim();
    const languageId = Number(formData.get("languageId") ?? 0);
    if (keyword === "" || query === "" || !Number.isInteger(languageId) || languageId <= 0) {
      redirect(`/admin/seo-urls?error=${encodeURIComponent("الكلمة والمسار واللغة مطلوبين.")}`);
    }
    await run(() => adminCreateSeoUrl({ keyword, query, languageId }), "/admin/seo-urls");
  }

  async function update(formData: FormData) {
    "use server";
    const id = Number(formData.get("id"));
    const keyword = String(formData.get("keyword") ?? "").trim();
    const query = String(formData.get("query") ?? "").trim();
    if (!Number.isInteger(id) || keyword === "" || query === "") return;
    await run(() => adminUpdateSeoUrl(id, { keyword, query }), "/admin/seo-urls");
  }

  async function remove(formData: FormData) {
    "use server";
    const id = Number(formData.get("id"));
    if (!Number.isInteger(id)) return;
    await run(() => adminDeleteSeoUrl(id), "/admin/seo-urls");
  }

  return (
    <div className="space-y-6">
      <PageHeader title="روابط SEO" meta="الكلمة اللي الزائر بيشوفها في العنوان، والصفحة اللي بتروح لها." />
      {error ? <ErrorNote>{error}</ErrorNote> : null}
      {ok ? <Notice>تم الحفظ.</Notice> : null}

      <section className="rounded-[var(--radius-card)] border border-line bg-surface p-4">
        <h2 className="mb-3 text-sm font-semibold text-ink">رابط جديد</h2>
        <form action={create} className="flex flex-wrap items-end gap-3">
          <label className="space-y-1">
            <span className={fieldLabel}>الكلمة (المسار)</span>
            <input name="keyword" required maxLength={255} placeholder="مثال: coffee-machines" className={`${input} w-56`} dir="ltr" />
          </label>
          <label className="space-y-1">
            <span className={fieldLabel}>الصفحة (query)</span>
            <input name="query" required maxLength={255} placeholder="product_id=5532" className={`${input} w-56`} dir="ltr" />
          </label>
          <label className="space-y-1">
            <span className={fieldLabel}>اللغة</span>
            <select name="languageId" required className={`${input} w-40`} defaultValue={String(languages[0]?.id ?? 1)}>
              {languages.map((language) => (
                <option key={language.id} value={language.id}>
                  {language.name}
                </option>
              ))}
            </select>
          </label>
          <button type="submit" className={btnPrimary}>
            إضافة
          </button>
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
    ({ rows } = await adminSeoUrls());
  } catch (failure) {
    if (failure instanceof ApiError) return <ErrorNote>{failure.message}</ErrorNote>;
    throw failure;
  }

  if (rows.length === 0) {
    return <div className="rounded-[var(--radius-card)] border border-line bg-surface p-6 text-sm text-muted">مفيش روابط SEO مسجّلة.</div>;
  }

  return (
    <div className={tableWrap}>
      <table className="w-full text-sm">
        <thead className={tableHead}>
          <tr>
            <th className={th}>استعلام</th>
            <th className={th}>كلمات</th>
            <th className={th}>المتجر</th>
            <th className={th}>اللغة</th>
            <th className={th}>تحرير</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id}>
              <td className={`${td} font-medium text-ink`} dir="ltr" data-label="استعلام">
                {row.keyword}
              </td>
              <td className={`${td} text-xs text-ink-soft`} dir="ltr" data-label="كلمات">
                {row.query}
              </td>
              <td className={`${td} text-xs text-ink-soft`} data-label="المتجر">{row.storeName || "—"}</td>
              <td className={`${td} text-xs text-muted`} data-label="اللغة">{row.languageCode || row.id}</td>
              <td className={td} data-label="تحرير">
                <div className="flex flex-wrap items-center gap-2">
                  <form action={update} className="flex flex-wrap items-center gap-2">
                    <input type="hidden" name="id" value={row.id} />
                    <input name="keyword" defaultValue={row.keyword} maxLength={255} className={`${input} w-48`} dir="ltr" />
                    <input name="query" defaultValue={row.query} maxLength={255} className={`${input} w-48`} dir="ltr" />
                    <button type="submit" className="text-xs text-brand-700 hover:underline">
                      حفظ
                    </button>
                  </form>
                  <form action={remove}>
                    <input type="hidden" name="id" value={row.id} />
                    <ConfirmButton label="حذف" message={`حذف الرابط «${row.keyword}»؟`} />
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
