import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import {
  adminCategoryTree,
  adminDeleteCategory,
  adminState,
  adminUpdateCategory,
  adminUploadCategoryImage,
} from "@/lib/api/admin";
import { SafeImage } from "@/components/store/safe-image";
import { productImageUrl } from "@/lib/images";
import { Notice, PageHeader, btnPrimary, btnSecondary, fieldLabel, input } from "../../ui";

export const metadata: Metadata = { title: "تعديل قسم" };
export const instant = false;

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ saved?: string; error?: string }>;
};

/** One category: its name, its place in the tree, and its picture. */
export default async function EditCategoryPage({ params, searchParams }: Props) {
  const state = await adminState();
  if (!state) redirect("/admin/login");
  if (!state.signedIn) redirect("/admin/login");

  const { id: rawId } = await params;
  const id = Number(rawId);
  if (!Number.isInteger(id) || id <= 0) notFound();

  const { saved, error } = await searchParams;

  let rows: Awaited<ReturnType<typeof adminCategoryTree>> = [];
  try {
    rows = await adminCategoryTree();
  } catch (failure) {
    if (failure instanceof ApiError && failure.status === 401) redirect("/admin/login");
    throw failure;
  }

  const category = rows.find((row) => row.id === id);
  if (!category) notFound();
  const options = rows.filter((row) => row.id !== id);

  async function save(formData: FormData) {
    "use server";
    try {
      await adminUpdateCategory(id, {
        name: String(formData.get("name") ?? "").trim(),
        description: String(formData.get("description") ?? ""),
        parentId: Number(formData.get("parentId") ?? "0"),
        sortOrder: Number(formData.get("sortOrder") ?? "0"),
        status: formData.get("status") === "on",
        top: formData.get("top") === "on",
        columns: Number(formData.get("columns") ?? "1"),
        metaTitle: String(formData.get("metaTitle") ?? ""),
        metaDescription: String(formData.get("metaDescription") ?? ""),
        metaKeyword: String(formData.get("metaKeyword") ?? ""),
      });
    } catch (failure) {
      if (failure instanceof ApiError) redirect(`/admin/categories/${id}?error=1`);
      throw failure;
    }
    redirect(`/admin/categories/${id}?saved=1`);
  }

  async function uploadImage(formData: FormData) {
    "use server";
    const file = formData.get("image");
    if (!(file instanceof File) || file.size === 0) redirect(`/admin/categories/${id}?error=1`);
    try {
      await adminUploadCategoryImage(id, file);
    } catch (failure) {
      if (failure instanceof ApiError) redirect(`/admin/categories/${id}?error=1`);
      throw failure;
    }
    redirect(`/admin/categories/${id}?saved=1`);
  }

  async function remove() {
    "use server";
    try {
      await adminDeleteCategory(id);
    } catch (failure) {
      if (failure instanceof ApiError) {
        redirect(`/admin/categories?error=${failure.code === "has_children" ? "children" : failure.code === "has_products" ? "products" : "1"}`);
      }
      throw failure;
    }
    redirect("/admin/categories?saved=1");
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title={`تعديل قسم ${category.id}`}
        meta={`${category.productCount} منتج في القسم`}
        action={
          <Link href="/admin/categories" className={btnSecondary}>
            رجوع للأقسام
          </Link>
        }
      />

      {saved ? <Notice>تم الحفظ.</Notice> : null}
      {error ? (
        <p className="rounded-[var(--radius-card)] border border-accent-100 bg-accent-100/40 px-3 py-2 text-sm text-accent-600">
          تعذّر تنفيذ العملية. راجع البيانات وجرّب تاني.
        </p>
      ) : null}

      <section className="rounded-[var(--radius-card)] border border-line bg-surface">
        <form action={save} className="grid gap-4 p-3.5 sm:grid-cols-2 lg:grid-cols-3">
          <label className="block">
            <span className={`mb-1 block ${fieldLabel}`}>اسم القسم</span>
            <input name="name" defaultValue={category.name} required maxLength={255} className={input} />
          </label>
          <label className="block">
            <span className={`mb-1 block ${fieldLabel}`}>القسم الأب</span>
            <select name="parentId" defaultValue={String(category.parentId)} className={input}>
              <option value="0">بدون (قسم رئيسي)</option>
              {options.map((option) => (
                <option key={option.id} value={option.id}>
                  {`${"— ".repeat(option.depth)}${option.name || `قسم ${option.id}`}`}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className={`mb-1 block ${fieldLabel}`}>ترتيب الفرز</span>
            <input name="sortOrder" type="number" defaultValue={category.sortOrder} dir="ltr" className={input} />
          </label>
          <label className="block">
            <span className={`mb-1 block ${fieldLabel}`}>عدد الأعمدة</span>
            <input name="columns" type="number" min={0} defaultValue={category.columns} dir="ltr" className={input} />
          </label>
          <label className="block sm:col-span-2 lg:col-span-3">
            <span className={`mb-1 block ${fieldLabel}`}>الوصف</span>
            <textarea name="description" defaultValue={category.description} rows={4} className={input} />
          </label>
          <label className="block">
            <span className={`mb-1 block ${fieldLabel}`}>عنوان الميتا تاج</span>
            <input name="metaTitle" defaultValue={category.metaTitle} maxLength={255} className={input} />
          </label>
          <label className="block">
            <span className={`mb-1 block ${fieldLabel}`}>وصف ميتا تاج</span>
            <input name="metaDescription" defaultValue={category.metaDescription} maxLength={255} className={input} />
          </label>
          <label className="block">
            <span className={`mb-1 block ${fieldLabel}`}>كلمات ميتا تاج</span>
            <input name="metaKeyword" defaultValue={category.metaKeyword} maxLength={255} className={input} />
          </label>
          <div className="flex items-center gap-4 border-t border-line pt-3 sm:col-span-2 lg:col-span-3">
            <label className="flex items-center gap-2 text-sm text-ink-soft">
              <input type="checkbox" name="status" defaultChecked={category.status} className="size-4" />
              الحالة
            </label>
            <label className="flex items-center gap-2 text-sm text-ink-soft">
              <input type="checkbox" name="top" defaultChecked={category.top} className="size-4" />
              العرض في القائمة العلوية
            </label>
            <button type="submit" className={btnPrimary}>
              حفظ
            </button>
          </div>
        </form>
      </section>

      <section className="rounded-[var(--radius-card)] border border-line bg-surface">
        <div className="border-b border-line px-3.5 py-2.5">
          <h2 className="text-sm font-semibold text-ink">صورة القسم</h2>
        </div>
        <div className="flex flex-wrap items-center gap-4 p-3.5">
          <span className="flex size-16 items-center justify-center overflow-hidden rounded-[var(--radius-control)] border border-line bg-canvas">
            <SafeImage src={productImageUrl(category.image)} alt="" className="size-full object-cover" logoClassName="size-7 opacity-40" />
          </span>
          <form action={uploadImage} className="flex flex-wrap items-center gap-2">
            <input type="file" name="image" accept="image/jpeg,image/png,image/webp,image/avif" required className="text-xs text-ink-soft" />
            <button type="submit" className={btnSecondary}>
              رفع الصورة
            </button>
          </form>
        </div>
      </section>

      <section className="rounded-[var(--radius-card)] border border-accent-100 bg-accent-100/30">
        <div className="flex flex-wrap items-center justify-between gap-3 p-3.5">
          <p className="text-xs text-ink-soft">
            مسح القسم متاح فقط لو مفيش أقسام فرعية ولا منتجات مرتبطة بيه.
          </p>
          <form action={remove}>
            <button type="submit" className="rounded-[var(--radius-control)] border border-accent-500/40 bg-surface px-3 py-1.5 text-xs font-medium text-accent-600 hover:bg-accent-100">
              حذف القسم
            </button>
          </form>
        </div>
      </section>
    </div>
  );
}
