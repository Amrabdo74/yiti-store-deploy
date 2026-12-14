import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { adminInformationPages, adminSaveInformationPage, adminState } from "@/lib/api/admin";
import { Notice, PageHeader, btnPrimary, btnSecondary, fieldLabel, input } from "../../ui";

export const metadata: Metadata = { title: "تعديل صفحة" };
export const instant = false;

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ saved?: string; error?: string }>;
};

/** One information page, in each language the store has. */
export default async function EditPagePage({ params, searchParams }: Props) {
  const state = await adminState();
  if (!state) redirect("/admin/login");
  if (!state.signedIn) redirect("/admin/login");

  const { id: rawId } = await params;
  const id = Number(rawId);
  if (!Number.isInteger(id) || id <= 0) notFound();
  const { saved, error } = await searchParams;

  let rows: Awaited<ReturnType<typeof adminInformationPages>> = [];
  try {
    rows = await adminInformationPages();
  } catch (failure) {
    if (failure instanceof ApiError && failure.status === 401) redirect("/admin/login");
    throw failure;
  }
  const page = rows.find((row) => row.id === id);
  if (!page) notFound();
  const languagesInPage = page.languages;
  const currentSortOrder = page.sortOrder;

  async function save(formData: FormData) {
    "use server";
    const languages = languagesInPage.map((language) => ({
      languageId: language.languageId,
      title: String(formData.get(`title-${language.languageId}`) ?? ""),
      description: String(formData.get(`description-${language.languageId}`) ?? ""),
      metaTitle: String(formData.get(`metaTitle-${language.languageId}`) ?? ""),
      metaDescription: String(formData.get(`metaDescription-${language.languageId}`) ?? ""),
      metaKeyword: String(formData.get(`metaKeyword-${language.languageId}`) ?? ""),
    }));
    const sortOrder = Number(formData.get("sortOrder") ?? currentSortOrder);
    try {
      await adminSaveInformationPage({
        id,
        status: formData.get("status") === "on",
        bottom: formData.get("bottom") === "on",
        sortOrder: Number.isFinite(sortOrder) ? sortOrder : currentSortOrder,
        languages,
      });
    } catch (failure) {
      if (failure instanceof ApiError) redirect(`/admin/pages/${id}?error=1`);
      throw failure;
    }
    redirect(`/admin/pages/${id}?saved=1`);
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title={`تعديل صفحة ${id}`}
        meta="النص بيظهر في المتجر بعد الحفظ مباشرة"
        action={
          <Link href="/admin/pages" className={btnSecondary}>
            رجوع للصفحات
          </Link>
        }
      />

      {saved ? <Notice>تم الحفظ.</Notice> : null}
      {error ? (
        <p className="rounded-[var(--radius-card)] border border-accent-100 bg-accent-100/40 px-3 py-2 text-sm text-accent-600">
          تعذّر الحفظ. راجع البيانات.
        </p>
      ) : null}

      <form action={save} className="space-y-4">
        <section className="flex flex-wrap items-end gap-4 rounded-[var(--radius-card)] border border-line bg-surface px-3.5 py-2.5">
          <label className="flex items-center gap-2 text-sm text-ink-soft">
            <input type="checkbox" name="status" defaultChecked={page.status} className="size-4" />
            الحالة
          </label>
          <label className="flex items-center gap-2 text-sm text-ink-soft">
            <input type="checkbox" name="bottom" defaultChecked={page.bottom} className="size-4" />
            عرض في الفوتر
          </label>
          <label className="space-y-1">
            <span className={`block ${fieldLabel}`}>ترتيب الفرز</span>
            <input name="sortOrder" type="number" min={0} defaultValue={page.sortOrder} dir="ltr" className={`${input} w-24`} />
          </label>
        </section>

        {page.languages.map((language) => (
          <section key={language.languageId} className="rounded-[var(--radius-card)] border border-line bg-surface">
            <div className="border-b border-line px-3.5 py-2.5">
              <h2 className="text-sm font-semibold text-ink">
                {language.code === "en" ? "English" : "العربية"}
              </h2>
            </div>
            <div className="space-y-3 p-3.5">
              <label className="block">
                <span className={`mb-1 block ${fieldLabel}`}>عنوان الصفحة</span>
                <input
                  name={`title-${language.languageId}`}
                  defaultValue={language.title}
                  required
                  maxLength={64}
                  dir={language.code === "en" ? "ltr" : "rtl"}
                  className={input}
                />
              </label>
              <label className="block">
                <span className={`mb-1 block ${fieldLabel}`}>الوصف</span>
                <textarea
                  name={`description-${language.languageId}`}
                  defaultValue={language.description}
                  rows={14}
                  dir={language.code === "en" ? "ltr" : "rtl"}
                  className={`${input} font-mono text-xs`}
                />
              </label>
              <label className="block">
                <span className={`mb-1 block ${fieldLabel}`}>عنوان ميتا تاج</span>
                <input
                  name={`metaTitle-${language.languageId}`}
                  defaultValue={language.metaTitle}
                  maxLength={255}
                  dir={language.code === "en" ? "ltr" : "rtl"}
                  className={input}
                />
              </label>
              <label className="block">
                <span className={`mb-1 block ${fieldLabel}`}>وصف ميتا تاج</span>
                <input
                  name={`metaDescription-${language.languageId}`}
                  defaultValue={language.metaDescription}
                  maxLength={255}
                  dir={language.code === "en" ? "ltr" : "rtl"}
                  className={input}
                />
              </label>
              <label className="block">
                <span className={`mb-1 block ${fieldLabel}`}>كلمات ميتا تاج</span>
                <input
                  name={`metaKeyword-${language.languageId}`}
                  defaultValue={language.metaKeyword}
                  maxLength={255}
                  dir={language.code === "en" ? "ltr" : "rtl"}
                  className={input}
                />
              </label>
            </div>
          </section>
        ))}

        <button type="submit" className={btnPrimary}>
          حفظ الصفحة
        </button>
      </form>
    </div>
  );
}
