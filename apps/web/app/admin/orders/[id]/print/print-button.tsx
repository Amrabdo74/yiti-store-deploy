"use client";

/** Prints the page as it stands: no data changes, just the browser dialog. */
export function PrintButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="rounded-[var(--radius-card)] bg-brand-700 px-4 py-2 text-sm font-medium text-white hover:bg-brand-800 print:hidden"
    >
      طباعة
    </button>
  );
}
