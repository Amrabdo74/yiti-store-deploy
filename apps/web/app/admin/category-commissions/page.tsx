import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { ApiError } from "@/lib/api/client";
import { adminCategoryCommissions, adminCategories, adminSaveCategoryCommission, adminState } from "@/lib/api/admin";
import { EmptyState, ErrorNote, Notice, PageHeader, btnPrimary, fieldLabel, input, tableHead, tableWrap, td, th } from "../ui";

export const metadata: Metadata = { title: "عمولة الأقسام" };
export const instant = false;

type Props = { searchParams: Promise<{ ok?: string; error?: string }> };

/** عمولة الأقسام: one rate per category, in the old screen's columns. */
export default async function AdminCategoryCommissionsPage({ searchParams }: Props) {
  const state = await adminState();
  if (!state) redirect("/admin/login");
  if (state.setupRequired) redirect("/admin/setup");
  if (!state.signedIn) redirect("/admin/login");
  const { ok, error } = await searchParams;

  let items: Awaited<ReturnType<typeof adminCategoryCommissions>>["items"] = [];
  let categories: Awaited<ReturnType<typeof adminCategories>> = [];
  let failed = false;
  try {
    const [list, tree] = await Promise.all([adminCategoryCommissions(), adminCategories()]);
    items = list.items;
    categories = tree;
  } catch (failure) {
    if (failure instanceof ApiError && failure.status === 401) redirect("/admin/login");
    failed = true;
  }

  async function save(formData: FormData) {
    "use server";
    const categoryId = Number(formData.get("categoryId"));
    const percent = Number(String(formData.get("percent") ?? "0").replace(/[^\d.-]/g, "") || 0);
    const fixed = Number(String(formData.get("fixed") ?? "0").replace(/[^\d.-]/g, "") || 0);
    const sellerGroup = Number(String(formData.get("sellerGroup") ?? "1").replace(/[^\d.-]/g, "") || 1);
    if (!Number.isInteger(categoryId) || categoryId <= 0) {
      redirect(`/admin/category-commissions?error=${encodeURIComponent("اختار القسم.")}`);
    }
    try {
      await adminSaveCategoryCommission({ categoryId, percent, fixed, sellerGroup: sellerGroup > 0 ? sellerGroup : 1 });
    } catch (failure) {
      if (failure instanceof ApiError) {
        redirect(`/admin/category-commissions?error=${encodeURIComponent(failure.message)}`);
      }
      throw failure;
    }
    revalidatePath("/admin/category-commissions");
    redirect("/admin/category-commissions?ok=1");
  }

  return (
    <div className="space-y-4">
      <PageHeader title="عمولة الأقسام" meta={`${items.length} قسم له عمولة`} />
      {error ? <ErrorNote>{error}</ErrorNote> : null}
      {ok ? <Notice>تم الحفظ.</Notice> : null}

      {failed ? (
        <EmptyState>تعذّر قراءة العمولات الآن.</EmptyState>
      ) : items.length === 0 ? (
        <EmptyState>مفيش عمولات على الأقسام لسه.</EmptyState>
      ) : (
        <div className={tableWrap}>
          <table className="w-full text-sm">
            <thead className={tableHead}>
              <tr>
                <th className={th}>الفئة</th>
                <th className={th}>العمولات (٪)</th>
                <th className={th}>العمولات الثابتة</th>
                <th className={th}>مجموعة البائع</th>
                <th className={th}>عمل</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {items.map((row) => (
                <tr key={row.id}>
                  <td className={td} data-label="الفئة">{row.categoryName}</td>
                  <td className={td} data-label="العمولات (٪)" dir="ltr">{row.percent}</td>
                  <td className={td} data-label="العمولات الثابتة" dir="ltr">{row.fixed}</td>
                  <td className={td} data-label="مجموعة البائع" dir="ltr">{row.sellerGroup}</td>
                  <td className={td} data-label="عمل">
                    <span className="text-xs text-muted" dir="ltr">#{row.id}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <section className="rounded-[var(--radius-card)] border border-line bg-surface p-3.5">
        <h2 className="mb-3 text-sm font-semibold text-ink">إضافة</h2>
        <form action={save} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="block lg:col-span-2">
            <span className={fieldLabel}>الفئة</span>
            <select name="categoryId" className={input} required>
              <option value="">اختار القسم</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className={fieldLabel}>العمولات (٪)</span>
            <input name="percent" type="number" step="0.01" min="0" max="100" defaultValue={0} dir="ltr" className={input} />
          </label>
          <label className="block">
            <span className={fieldLabel}>العمولات الثابتة</span>
            <input name="fixed" type="number" step="0.01" min="0" defaultValue={0} dir="ltr" className={input} />
          </label>
          <label className="block">
            <span className={fieldLabel}>مجموعة البائع</span>
            <input name="sellerGroup" type="number" min="1" defaultValue={1} dir="ltr" className={input} />
          </label>
          <div className="lg:col-span-4">
            <button type="submit" className={btnPrimary}>
              حفظ
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
