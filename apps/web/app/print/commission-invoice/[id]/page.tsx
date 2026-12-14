import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { adminCommissionInvoice, adminState } from "@/lib/api/admin";
import { InvoiceBody } from "../../../admin/commission-invoices/[id]/invoice-body";
import { PrintButton } from "./print-button";

export const metadata: Metadata = { title: "طباعة فاتورة عمولات" };
export const instant = false;

type Props = { params: Promise<{ id: string }> };

/**
 * The print-only render of a commission invoice, the old page's طباعة target: the
 * invoice and nothing else, so what prints is the sheet and not the dashboard around
 * it. It lives outside the admin segment on purpose — a nested route would inherit the
 * admin rail.
 */
export default async function CommissionInvoicePrintPage({ params }: Props) {
  const state = await adminState();
  if (!state) redirect("/admin/login");
  if (state.setupRequired) redirect("/admin/setup");
  if (!state.signedIn) redirect("/admin/login");

  const { id } = await params;
  let invoice: Awaited<ReturnType<typeof adminCommissionInvoice>> | null = null;
  try {
    invoice = await adminCommissionInvoice(Number(id));
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) redirect("/admin/login");
    invoice = null;
  }

  return (
    <div className="mx-auto max-w-4xl p-6 print:p-0">
      <div className="mb-4 flex justify-end">
        <PrintButton />
      </div>
      {invoice ? <InvoiceBody invoice={invoice} /> : <p className="text-sm text-muted">الفاتورة غير موجودة.</p>}
    </div>
  );
}
