"use client";

import { useActionState } from "react";
import { generateInvoice, type InvoiceState } from "./actions";

const initial: InvoiceState = {};

/** Date range plus the generate button, beside the seller's own numbers. */
export function InvoiceForm({ storeId }: { storeId: number }) {
  const [state, action, pending] = useActionState(generateInvoice, initial);

  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="storeId" value={storeId} />
      <div className="flex flex-wrap items-end gap-2">
        <label className="block">
          <span className="mb-1 block text-xs text-muted">من تاريخ</span>
          <input name="from" type="date" dir="ltr" className="rounded-[var(--radius-control)] border border-line bg-surface px-3 py-2 text-sm" />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs text-muted">إلى تاريخ</span>
          <input name="to" type="date" dir="ltr" className="rounded-[var(--radius-control)] border border-line bg-surface px-3 py-2 text-sm" />
        </label>
        <button type="submit" disabled={pending} className="rounded-[var(--radius-control)] bg-brand-800 px-4 py-2 text-sm text-white disabled:opacity-60">
          {pending ? "بيتولد…" : "توليد فاتورة عمولة"}
        </button>
      </div>
      {state.error ? <p role="alert" className="text-xs text-accent-600">{state.error}</p> : null}
      {state.notice ? <p className="text-xs text-brand-700">{state.notice}</p> : null}
    </form>
  );
}
