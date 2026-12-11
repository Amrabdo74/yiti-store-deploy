"use client";

/**
 * Deletes an order after an explicit confirmation.
 *
 * The order and its own rows go; no customer, product or other order is
 * touched. The dialog is the guard against a stray click.
 */
export function DeleteOrderButton() {
  return (
    <button
      type="submit"
      onClick={(event) => {
        if (!window.confirm("حذف الطلب نهائيًا مع صفوفه (المنتجات، الإجماليات، سجل الحالات)؟")) {
          event.preventDefault();
        }
      }}
      className="rounded-[var(--radius-card)] border border-accent-100 bg-accent-100/40 px-3 py-2 text-sm text-accent-600 hover:bg-accent-100"
    >
      حذف الطلب
    </button>
  );
}
