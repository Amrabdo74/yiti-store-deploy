"use client";

import { useMemo, useState, type ReactNode } from "react";
import { btnPrimary, btnSecondary, fieldLabel, input } from "../ui";
import { RichTextEditor } from "./rich-text";

export type ProductFormDefaults = {
  name: string;
  description: string;
  model: string;
  sku: string;
  price: string;
  quantity: string;
  status: boolean;
  categoryIds: number[];
  manufacturerId: number;
  taxClassId: number;
};

/** One card in the form: a titled group of fields. */
function Group({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="rounded-[var(--radius-card)] border border-line bg-surface p-4">
      <div className="mb-3 flex items-baseline justify-between gap-2">
        <h2 className="text-sm font-semibold text-ink">{title}</h2>
        {hint ? <span className="text-xs text-muted">{hint}</span> : null}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">{children}</div>
    </section>
  );
}

/**
 * The fields the admin owns on a product, shared by the create and edit
 * screens: grouped so a long form reads in three decisions, not twenty fields.
 */
export function ProductForm({
  action,
  defaults,
  categories,
  brands,
  taxClasses,
  submitLabel,
  cancelHref,
  children,
}: {
  action: (formData: FormData) => Promise<void>;
  defaults: ProductFormDefaults;
  categories: { id: number; name: string; parentId: number }[];
  brands: { id: number; name: string }[];
  taxClasses: { id: number; name: string }[];
  submitLabel: string;
  cancelHref: string;
  children?: ReactNode;
}) {
  const [openCategories, setOpenCategories] = useState(defaults.categoryIds.length > 0);
  const [term, setTerm] = useState("");
  const [picked, setPicked] = useState<number[]>(defaults.categoryIds);

  const shown = useMemo(() => {
    const needle = term.trim();
    if (!needle) return categories;
    return categories.filter((category) => category.name.includes(needle));
  }, [categories, term]);

  function toggle(id: number, on: boolean) {
    setPicked((current) => (on ? [...current, id] : current.filter((value) => value !== id)));
  }

  return (
    <form action={action} className="grid gap-3">
      <Group title="بيانات المنتج">
        <label className="block text-sm sm:col-span-2">
          <span className={fieldLabel}>اسم المنتج</span>
          <input name="name" required defaultValue={defaults.name} maxLength={255} className={`mt-1 ${input}`} />
        </label>
        <RichTextEditor name="description" defaultValue={defaults.description} />
        <label className="block text-sm">
          <span className={fieldLabel}>الكود (model)</span>
          <input name="model" defaultValue={defaults.model} maxLength={64} dir="ltr" className={`mt-1 ${input}`} />
        </label>
        <label className="block text-sm">
          <span className={fieldLabel}>SKU</span>
          <input name="sku" defaultValue={defaults.sku} maxLength={64} dir="ltr" className={`mt-1 ${input}`} />
        </label>
        {/* The old product form carries a brand and a tax class; 0 is its «none». */}
        <label className="block text-sm">
          <span className={fieldLabel}>الماركة</span>
          <select name="manufacturerId" defaultValue={String(defaults.manufacturerId)} className={`mt-1 ${input}`}>
            <option value="0">بدون ماركة</option>
            {brands.map((brand) => (
              <option key={brand.id} value={brand.id}>
                {brand.name}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm">
          <span className={fieldLabel}>نوع الضريبة</span>
          <select name="taxClassId" defaultValue={String(defaults.taxClassId)} className={`mt-1 ${input}`}>
            <option value="0">بدون ضريبة</option>
            {taxClasses.map((entry) => (
              <option key={entry.id} value={entry.id}>
                {entry.name}
              </option>
            ))}
          </select>
        </label>
      </Group>

      <Group title="السعر والمخزون">
        <label className="block text-sm">
          <span className={fieldLabel}>السعر (ر.ع.)</span>
          <input
            name="price"
            type="number"
            step="0.001"
            min="0"
            required
            defaultValue={defaults.price}
            dir="ltr"
            className={`mt-1 ${input} text-start`}
          />
        </label>
        <label className="block text-sm">
          <span className={fieldLabel}>المخزون</span>
          <input
            name="quantity"
            type="number"
            min="0"
            step="1"
            required
            defaultValue={defaults.quantity}
            dir="ltr"
            className={`mt-1 ${input} text-start`}
          />
        </label>
      </Group>

      <Group title="النشر">
        <label className="flex items-center gap-2 text-sm text-ink sm:col-span-2">
          <input type="checkbox" name="status" defaultChecked={defaults.status} className="size-4" />
          مفعّل في المتجر
        </label>
      </Group>

      <section className="rounded-[var(--radius-card)] border border-line bg-surface">
        <button
          type="button"
          onClick={() => setOpenCategories((value) => !value)}
          aria-expanded={openCategories}
          className="flex w-full items-center justify-between gap-2 px-4 py-3 text-start"
        >
          <span className="flex items-baseline gap-2">
            <span className="text-sm font-semibold text-ink">الأقسام</span>
            <span className="text-xs text-muted">
              {picked.length > 0 ? `${picked.length} مختار` : "مفيش قسم مختار"}
            </span>
          </span>
          <span className="text-xs text-brand-700">{openCategories ? "إخفاء" : "تعديل"}</span>
        </button>
        {openCategories ? (
          <div className="border-t border-line p-3">
            <input
              value={term}
              onChange={(event) => setTerm(event.target.value)}
              placeholder="ابحث في الأقسام"
              className={input}
            />
            <div className="mt-2 grid max-h-64 gap-1 overflow-y-auto sm:grid-cols-2">
              {shown.length === 0 ? <p className="px-1 py-2 text-sm text-muted">مفيش قسم بالاسم ده.</p> : null}
              {shown.map((category) => (
                <label
                  key={category.id}
                  className="flex items-center gap-2 rounded-[8px] px-2 py-1.5 text-sm text-ink hover:bg-canvas"
                >
                  <input
                    type="checkbox"
                    name="categoryIds"
                    value={category.id}
                    defaultChecked={defaults.categoryIds.includes(category.id)}
                    onChange={(event) => toggle(category.id, event.target.checked)}
                    className="size-4"
                  />
                  <span className={category.parentId ? "text-ink-soft" : "text-ink"}>
                    {category.parentId ? "— " : ""}
                    {category.name || `قسم ${category.id}`}
                  </span>
                </label>
              ))}
            </div>
          </div>
        ) : (
          picked.map((id) => <input key={id} type="hidden" name="categoryIds" value={id} />)
        )}
      </section>

      <div className="flex items-center gap-2">
        <button type="submit" className={btnPrimary}>
          {submitLabel}
        </button>
        <a href={cancelHref} className={btnSecondary}>
          إلغاء
        </a>
        {children}
      </div>
    </form>
  );
}
