"use client";

/** The print view's one control; the browser's own print dialog does the work. */
export function PrintButton() {
  return (
    <button type="button" onClick={() => window.print()} className="rounded border border-line px-3 py-1.5 text-sm print:hidden">
      طباعة
    </button>
  );
}
