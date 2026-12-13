import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { Suspense } from "react";
import {
  adminCreateTranslation,
  adminDeleteTranslation,
  adminState,
  adminTranslations,
  adminUpdateTranslation,
} from "@/lib/api/admin";
import { ApiError } from "@/lib/api/client";
import { ErrorNote, Notice, PageHeader, btnPrimary, fieldLabel, input, tableHead, tableWrap, td, th } from "../ui";
import { ConfirmButton } from "../users/confirm-button";

export const instant = false;

export const metadata: Metadata = { title: "محرر اللغات" };

const BACK = "/admin/translation";

async function run(action: () => Promise<unknown>) {
  "use server";
  try {
    await action();
  } catch (failure) {
    if (failure instanceof ApiError) redirect(`${BACK}?error=${encodeURIComponent(failure.message)}`);
    throw failure;
  }
  revalidatePath(BACK);
  redirect(`${BACK}?ok=1`);
}

/**
 * The store's translation overrides, in the old admin's own columns.
 *
 * A row replaces one language key on one route, for one store; the value is
 * what the storefront prints instead of the language file's own text.
 */
export default async function TranslationPage({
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
    const storeId = Number(formData.get("storeId"));
    const languageId = Number(formData.get("languageId"));
    const route = String(formData.get("route") ?? "").trim();
    const key = String(formData.get("key") ?? "").trim();
    const value = String(formData.get("value") ?? "");
    if (!Number.isInteger(storeId) || !Number.isInteger(languageId) || route === "" || key === "") {
      redirect(`${BACK}?error=${encodeURIComponent("المتجر واللغة والمسار ومفتاح الكود مطلوبين.")}`);
    }
    await run(() => adminCreateTranslation({ storeId, languageId, route, key, value }));
  }

  async function update(formData: FormData) {
    "use server";
    const id = Number(formData.get("id"));
    const value = String(formData.get("value") ?? "");
    if (!Number.isInteger(id)) return;
    await run(() => adminUpdateTranslation(id, value));
  }

  async function remove(formData: FormData) {
    "use server";
    const id = Number(formData.get("id"));
    if (!Number.isInteger(id)) return;
    await run(() => adminDeleteTranslation(id));
  }

  return (
    <div className="space-y-4">
      <PageHeader title="محرر اللغات" meta="نصوص المتجر اللي بتتغيّر من غير ما تتعدل في ملفات اللغة." />
      {error ? <ErrorNote>{error}</ErrorNote> : null}
      {ok ? <Notice>تم الحفظ.</Notice> : null}

      <Suspense fallback={<div className="h-64 animate-pulse rounded-[var(--radius-card)] border border-line bg-surface" />}>
        <Body create={create} update={update} remove={remove} />
      </Suspense>
    </div>
  );
}

type Actions = {
  create: (formData: FormData) => Promise<void>;
  update: (formData: FormData) => Promise<void>;
  remove: (formData: FormData) => Promise<void>;
};

async function Body(actions: Actions) {
  let data;
  try {
    data = await adminTranslations();
  } catch (failure) {
    if (failure instanceof ApiError) return <ErrorNote>{failure.message}</ErrorNote>;
    throw failure;
  }
  const { rows, stores, languages } = data;

  return (
    <div className="space-y-4">
      <section className="rounded-[var(--radius-card)] border border-line bg-surface p-4">
        <h2 className="mb-3 text-sm font-semibold text-ink">إضافة</h2>
        <form action={actions.create} className="flex flex-wrap items-end gap-3">
          <label className="space-y-1">
            <span className={fieldLabel}>المتجر</span>
            <select name="storeId" className={`${input} w-40`} defaultValue={stores[0]?.id ?? ""}>
              {stores.map((store) => (
                <option key={store.id} value={store.id}>
                  {store.name || `متجر ${store.id}`}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1">
            <span className={fieldLabel}>اللغة</span>
            <select name="languageId" className={`${input} w-32`} defaultValue={languages[0]?.id ?? ""}>
              {languages.map((language) => (
                <option key={language.id} value={language.id}>
                  {language.name}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1">
            <span className={fieldLabel}>المسار</span>
            <input name="route" required maxLength={64} placeholder="product/product" className={`${input} w-44`} dir="ltr" />
          </label>
          <label className="space-y-1">
            <span className={fieldLabel}>مفتاح الكود</span>
            <input name="key" required maxLength={64} placeholder="text_button_cart" className={`${input} w-44`} dir="ltr" />
          </label>
          <label className="space-y-1">
            <span className={fieldLabel}>القيمة</span>
            <input name="value" maxLength={2000} className={`${input} w-56`} />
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
              <th className={th}>المتجر</th>
              <th className={th}>اللغة</th>
              <th className={th}>المسار</th>
              <th className={th}>مفتاح الكود</th>
              <th className={th}>القيمة</th>
              <th className={th}>تحرير</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((row) => (
              <tr key={row.id}>
                <td className={`${td} text-ink-soft`} data-label="المتجر">{row.storeName || "—"}</td>
                <td className={`${td} text-ink-soft`} data-label="اللغة">{row.languageName || "—"}</td>
                <td className={`${td} text-xs text-ink-soft`} dir="ltr" data-label="المسار">{row.route}</td>
                <td className={`${td} text-xs text-ink-soft`} dir="ltr" data-label="مفتاح الكود">{row.key}</td>
                <td className={`${td} text-ink`} dir="auto" data-label="القيمة">{row.value}</td>
                <td className={td} data-label="تحرير">
                  <details>
                    <summary className="cursor-pointer text-xs text-brand-700">تحرير</summary>
                    <div className="mt-2 space-y-2">
                      <form action={actions.update} className="flex flex-wrap items-end gap-2">
                        <input type="hidden" name="id" value={row.id} />
                        <label className="space-y-1">
                          <span className={fieldLabel}>القيمة</span>
                          <input name="value" defaultValue={row.value} maxLength={2000} className={`${input} w-64`} />
                        </label>
                        <button type="submit" className={btnPrimary}>
                          حفظ
                        </button>
                      </form>
                      <form action={actions.remove}>
                        <input type="hidden" name="id" value={row.id} />
                        <ConfirmButton label="حذف" message="حذف الترجمة دي؟" />
                      </form>
                    </div>
                  </details>
                </td>
              </tr>
            ))}
            {rows.length === 0 ? (
              <tr>
                <td className={`${td} text-muted`} colSpan={6}>
                  مفيش نصوص مترجمة لسه.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}
