import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { adminBulkImport, adminLanguages, adminSellers, adminState } from "@/lib/api/admin";
import { ErrorNote, Notice, PageHeader, SectionTitle, btnPrimary, fieldLabel, input } from "../ui";

export const metadata: Metadata = { title: "تحميل المنتجات بالجملة" };
export const instant = false;

/** تحميل المنتجات بالجملة: the old screen's export and import panels, same fields and order. */
export default async function BulkUploadPage({
  searchParams,
}: {
  searchParams: Promise<{ created?: string; failed?: string; error?: string }>;
}) {
  const state = await adminState();
  if (!state) redirect("/admin/login");
  if (state.setupRequired) redirect("/admin/setup");
  if (!state.signedIn) redirect("/admin/login");

  const query = await searchParams;
  let sellers: Awaited<ReturnType<typeof adminSellers>>["items"] = [];
  let languages: Awaited<ReturnType<typeof adminLanguages>>["rows"] = [];
  let failed = false;
  try {
    const [sellerList, languageList] = await Promise.all([adminSellers({ page: 1 }), adminLanguages()]);
    sellers = sellerList.items;
    languages = languageList.rows;
  } catch (failure) {
    if (failure instanceof ApiError && failure.status === 401) redirect("/admin/login");
    failed = true;
  }
  const defaultLanguage = languages.find((row) => row.isStore) ?? languages[0];

  async function importSheet(formData: FormData) {
    "use server";
    const sellerId = Number(formData.get("seller_id") ?? 0);
    const languageId = Number(formData.get("language") ?? 0) || 1;
    const file = formData.get("import");
    if (!sellerId) redirect("/admin/bulk-upload?error=seller");
    if (!(file instanceof File) || file.size === 0) redirect("/admin/bulk-upload?error=file");
    const csv = await file.text();
    try {
      const result = await adminBulkImport({ sellerId, languageId, csv });
      redirect(`/admin/bulk-upload?created=${result.created}&failed=${result.failed}`);
    } catch {
      redirect("/admin/bulk-upload?error=import");
    }
  }

  return (
    <div className="space-y-4">
      <PageHeader title="تحميل المنتجات بالجملة" />

      {query.error === "seller" ? <ErrorNote>اختر البائع الأول.</ErrorNote> : null}
      {query.error === "file" ? <ErrorNote>اختر ملف.</ErrorNote> : null}
      {query.error === "import" ? <ErrorNote>تعذّر استيراد الملف. راجع الأعمدة وحاول تاني.</ErrorNote> : null}
      {query.created ? (
        <Notice>
          تم استيراد {query.created} منتج{Number(query.failed) > 0 ? `، وفشل ${query.failed}` : ""}.
        </Notice>
      ) : null}
      {failed ? <ErrorNote>تعذّر تحميل البائعين واللغات.</ErrorNote> : null}

      <div className="rounded-[var(--radius-card)] border border-line bg-white p-4 text-sm text-ink-soft">
        <div>
          الوقت الأقصى المسموح به للتحميل: <span className="font-semibold text-ink">300</span> ثواني
        </div>
        <div>
          الحد الأقصى للملف المسموح بتحميله: <span className="font-semibold text-ink">2M</span>
        </div>
      </div>

      <div className="rounded-[var(--radius-card)] border border-line bg-white p-4">
        <SectionTitle>تصدير المنتج بالجملة</SectionTitle>
        <form action="/admin/bulk-upload/download" method="get" className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="block space-y-1">
            <span className={fieldLabel}>اختر البائع</span>
            <select name="seller" className={input} defaultValue="">
              <option value="">-----NONE-----</option>
              {sellers.map((row) => (
                <option key={row.sellerId} value={row.sellerId}>
                  {row.store || row.name} ({row.sellerId})
                </option>
              ))}
            </select>
          </label>
          <label className="block space-y-1">
            <span className={fieldLabel}>اختار اللغة</span>
            <select name="language" className={input} defaultValue={defaultLanguage?.id ?? 1}>
              {languages.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.name}
                </option>
              ))}
            </select>
          </label>
          <div className="sm:col-span-2">
            <button type="submit" className={btnPrimary}>تصدير</button>
          </div>
        </form>
      </div>

      <div className="rounded-[var(--radius-card)] border border-line bg-white p-4">
        <SectionTitle>استيراد المنتج بالجملة</SectionTitle>
        <form action={importSheet} className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="block space-y-1">
            <span className={fieldLabel}>اختر البائع</span>
            <select name="seller_id" className={input} defaultValue="">
              <option value="">-----NONE-----</option>
              {sellers.map((row) => (
                <option key={row.sellerId} value={row.sellerId}>
                  {row.store || row.name} ({row.sellerId})
                </option>
              ))}
            </select>
          </label>
          <label className="block space-y-1">
            <span className={fieldLabel}>اختار اللغة</span>
            <select name="language" className={input} defaultValue={defaultLanguage?.id ?? 1}>
              {languages.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block space-y-1 sm:col-span-2">
            <span className={fieldLabel}>الملف (CSV)</span>
            <input type="file" name="import" accept=".csv,text/csv" className={input} />
          </label>
          <div className="sm:col-span-2">
            <button type="submit" className={btnPrimary}>استيراد</button>
          </div>
        </form>
      </div>
    </div>
  );
}
