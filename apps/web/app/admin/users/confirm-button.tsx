"use client";

/** A submit button that asks before it removes something. */
export function ConfirmButton({ label, message }: { label: string; message: string }) {
  return (
    <button
      type="submit"
      onClick={(event) => {
        if (!window.confirm(message)) event.preventDefault();
      }}
      className="text-xs text-accent-600 hover:underline"
    >
      {label}
    </button>
  );
}
