import type { ReactNode } from "react";

export type ProductFormDefaults = {
  name: string;
  description: string;
  model: string;
  sku: string;
  price: string;
  quantity: string;
  status: boolean;
  categoryIds: number[];
};

/** The fields the admin owns on a product, shared by the create and edit screens. */
export function ProductForm({
  action,
  defaults,
  categories,
  submitLabel,
  children,
}: {
  action: (formData: FormData) => Promise<void>;
  defaults: ProductFormDefaults;
  categories: { id: number; name: string; parentId: number }[];
  submitLabel: string;
  children?: ReactNode;
}) {
  return (
    <form action={action} className="grid gap-4 rounded-[var(--radius-card)] border border-line bg-surface p-5 sm:grid-cols-2">
      <label className="block text-sm sm:col-span-2">
        <span className="text-ink-soft">اسم المنتج</span>
        <input name="name" required defaultValue={defaults.name} maxLength={255} className="mt-1 w-full rounded-[var(--radius-card)] border border-line bg-surface px-3 py-2" />
      </label>

      <label className="block text-sm sm:col-span-2">
        <span className="text-ink-soft">الوصف</span>
        <textarea name="description" rows={5} defaultValue={defaults.description} className="mt-1 w-full rounded-[var(--radius-card)] border border-line bg-surface px-3 py-2" />
      </label>

      <label className="block text-sm">
        <span className="text-ink-soft">الكود (model)</span>
        <input name="model" defaultValue={defaults.model} maxLength={64} className="mt-1 w-full rounded-[var(--radius-card)] border border-line bg-surface px-3 py-2" />
      </label>
      <label className="block text-sm">
        <span className="text-ink-soft">SKU</span>
        <input name="sku" defaultValue={defaults.sku} maxLength={64} className="mt-1 w-full rounded-[var(--radius-card)] border border-line bg-surface px-3 py-2" />
      </label>
      <label className="block text-sm">
        <span className="text-ink-soft">السعر (ر.ع.)</span>
        <input name="price" type="number" step="0.001" min="0" required defaultValue={defaults.price} className="mt-1 w-full rounded-[var(--radius-card)] border border-line bg-surface px-3 py-2" />
      </label>
      <label className="block text-sm">
        <span className="text-ink-soft">المخزون</span>
        <input name="quantity" type="number" min="0" step="1" required defaultValue={defaults.quantity} className="mt-1 w-full rounded-[var(--radius-card)] border border-line bg-surface px-3 py-2" />
      </label>

      <label className="flex items-center gap-2 text-sm text-ink-soft">
        <input type="checkbox" name="status" defaultChecked={defaults.status} className="size-4" />
        مفعّل في المتجر
      </label>

      <fieldset className="block text-sm sm:col-span-2">
        <legend className="text-ink-soft">الأقسام</legend>
        <div className="mt-1 grid gap-1 rounded-[var(--radius-card)] border border-line bg-surface p-2 sm:grid-cols-2">
          {categories.length === 0 ? <p className="px-1 py-2 text-sm text-muted">مفيش أقسام.</p> : null}
          {categories.map((category) => (
            <label key={category.id} className="flex items-center gap-2 rounded-[8px] px-2 py-1.5 text-ink hover:bg-canvas">
              <input
                type="checkbox"
                name="categoryIds"
                value={category.id}
                defaultChecked={defaults.categoryIds.includes(category.id)}
                className="size-4"
              />
              <span className={category.parentId ? "text-ink-soft" : "text-ink"}>
                {category.parentId ? "— " : ""}
                {category.name || `قسم ${category.id}`}
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="flex items-center gap-3 sm:col-span-2">
        <button type="submit" className="rounded-[var(--radius-card)] bg-brand-700 px-4 py-2 text-sm font-medium text-white hover:bg-brand-800">
          {submitLabel}
        </button>
        {children}
      </div>
    </form>
  );
}
