"use client";

/**
 * The delete button of one contact message.
 *
 * The work happens in the page's server action; this only asks first, so a
 * stray click cannot remove a message the store has not answered yet.
 */
export function DeleteMessage() {
  return (
    <button
      type="submit"
      onClick={(event) => {
        if (!window.confirm("حذف الرسالة نهائيًا؟")) event.preventDefault();
      }}
      className="rounded-[var(--radius-card)] border border-accent-100 bg-accent-100/40 px-3 py-2 text-sm text-accent-600 hover:bg-accent-100"
    >
      حذف
    </button>
  );
}
