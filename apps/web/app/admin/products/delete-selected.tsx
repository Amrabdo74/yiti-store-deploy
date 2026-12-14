"use client";

/**
 * The old product list's red حذف button: it submits the checkbox form, and only
 * after the browser's own confirm, the way `product_list.twig` does.
 */
export function DeleteSelectedButton({ formId }: { formId: string }) {
  return (
    <button
      type="button"
      onClick={() => {
        if (!window.confirm("متأكد إنك عايز تحذف المنتجات المختارة؟")) return;
        const form = document.getElementById(formId) as HTMLFormElement | null;
        form?.requestSubmit();
      }}
      className="rounded-[var(--radius-control)] bg-red-600 px-3 py-2 text-sm font-medium text-white hover:bg-red-700"
    >
      حذف
    </button>
  );
}
