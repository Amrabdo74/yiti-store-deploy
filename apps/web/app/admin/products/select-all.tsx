"use client";

/** The old list's header checkbox: it ticks every row in the same form. */
export function SelectAllBox() {
  return (
    <input
      type="checkbox"
      aria-label="اختيار الكل"
      onChange={(event) => {
        const form = event.currentTarget.form;
        if (!form) return;
        const checked = event.currentTarget.checked;
        form.querySelectorAll<HTMLInputElement>('input[name="selected"]').forEach((box) => {
          box.checked = checked;
        });
      }}
    />
  );
}
