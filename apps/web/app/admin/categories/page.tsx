import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { adminCategoryTree, adminState } from "@/lib/api/admin";
import { SafeImage } from "@/components/store/safe-image";
import { productImageUrl } from "@/lib/images";
import { EmptyState, Notice, PageHeader, StatusPill, btnPrimary, btnSecondary, fieldLabel, input } from "../ui";
import { createCategory } from "./actions";

export const metadata: Metadata = { title: "الأقسام" };
export const instant = false;

type Props = { searchParams: Promise<{ saved?: string; error?: string }> };

/**
 * The category tree.
 *
 * The list is the store's own order (sort order, then id), indented by depth so
 * a branch reads as a branch. Adding is one small form; editing a category is
 * its own screen, where the picture and the parent are changed.
 */
export default async function CategoriesPage({ searchParams }: Props) {
  const state = await adminState();
  if (!state) redirect("/admin/login");
  if (state.setupRequired) redirect("/admin/setup");
  if (!state.signedIn) redirect("/admin/login");

  const { saved, error } = await searchParams;

  let rows: Awaited<ReturnType<typeof adminCategoryTree>> = [];
  let failed = false;
  try {
    rows = await adminCategoryTree();
  } catch (failure) {
    if (failure instanceof ApiError && failure.status === 401) redirect("/admin/login");
    failed = true;
  }

  const options = rows.map((row) => ({ id: row.id, label: `${"— ".repeat(row.depth)}${row.name || `قسم ${row.id}`}` }));

  return (
    <div className="space-y-4">
      <PageHeader
        title="الأقسام"
        meta={`${rows.length} قسم — الترتيب زي ما هو في المتجر`}
        action={
          <Link href="/admin/products" className={btnSecondary}>
            المنتجات
          </Link>
        }
      />

      {saved ? <Notice>تم الحفظ.</Notice> : null}
      {error ? (
        <p className="rounded-[var(--radius-card)] border border-accent-100 bg-accent-100/40 px-3 py-2 text-sm text-accent-600">
          {error === "children" || error === "products"
            ? "مش هينفع نمسح القسم ده: فيه أقسام فرعية أو منتجات."
            : "تعذّر تنفيذ العملية. راجع البيانات وجرّب تاني."}
        </p>
      ) : null}

      <section className="rounded-[var(--radius-card)] border border-line bg-surface">
        <div className="border-b border-line px-3.5 py-2.5">
          <h2 className="text-sm font-semibold text-ink">إضافة قسم</h2>
        </div>
        <form action={createCategory} className="grid gap-4 p-3.5 sm:grid-cols-2 lg:grid-cols-3">
          <label className="block">
            <span className={`mb-1 block ${fieldLabel}`}>اسم القسم</span>
            <input name="name" required maxLength={255} className={input} />
          </label>
          <label className="block">
            <span className={`mb-1 block ${fieldLabel}`}>القسم الأب</span>
            <select name="parentId" defaultValue="0" className={input}>
              <option value="0">بدون (قسم رئيسي)</option>
              {options.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className={`mb-1 block ${fieldLabel}`}>الترتيب</span>
            <input name="sortOrder" type="number" defaultValue={0} dir="ltr" className={input} />
          </label>
          <div className="flex items-center gap-4 border-t border-line pt-3 sm:col-span-2 lg:col-span-3">
            <label className="flex items-center gap-2 text-sm text-ink-soft">
              <input type="checkbox" name="status" defaultChecked className="size-4" />
              مفعّل
            </label>
            <button type="submit" className={btnPrimary}>
              إضافة
            </button>
          </div>
        </form>
      </section>

      {failed ? (
        <p className="text-sm text-accent-600">تعذّر تحميل الأقسام.</p>
      ) : rows.length === 0 ? (
        <EmptyState>مفيش أقسام في المتجر.</EmptyState>
      ) : (
        <section className="overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface">
          <ul className="divide-y divide-line">
            {rows.map((row) => (
              <li key={row.id} className="flex flex-wrap items-center gap-3 px-3.5 py-2.5">
                <span style={{ width: `${row.depth * 18}px` }} aria-hidden />
                <span className="flex size-9 items-center justify-center overflow-hidden rounded-[var(--radius-control)] border border-line bg-canvas">
                  <SafeImage src={productImageUrl(row.image)} alt="" className="size-full object-cover" logoClassName="size-5 opacity-40" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-ink">{row.name || `قسم ${row.id}`}</span>
                  <span className="block text-xs text-muted">
                    #{row.id} · {row.productCount} منتج · ترتيب {row.sortOrder}
                  </span>
                </span>
                <StatusPill tone={row.status ? "ok" : "neutral"}>{row.status ? "مفعّل" : "مقفول"}</StatusPill>
                <Link href={`/admin/categories/${row.id}`} className="rounded-full border border-line px-2.5 py-1 text-xs text-ink-soft hover:border-brand-300 hover:text-brand-800">
                  تعديل
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
