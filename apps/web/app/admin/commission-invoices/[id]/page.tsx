import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { adminCommissionInvoice, adminState } from "@/lib/api/admin";
import { PageHeader, btnSecondary } from "../../ui";
import { InvoiceBody } from "./invoice-body";

export const metadata: Metadata = { title: "فاتورة عمولات" };
export const instant = false;

type Props = { params: Promise<{ id: string }> };

/**
 * فاتورة عمولات, the old commissioninvoice/view screen. The old page's one action is
 * طباعة, which opens the print-only render in a new tab; that render lives at
 * /print/commission-invoice/[id], outside the admin shell, and shares this body.
 */
export default async function AdminCommissionInvoicePage({ params }: Props) {
  const state = await adminState();
  if (!state) redirect("/admin/login");
  if (state.setupRequired) redirect("/admin/setup");
  if (!state.signedIn) redirect("/admin/login");

  const { id } = await params;
  const invoiceId = Number(id);

  let invoice: Awaited<ReturnType<typeof adminCommissionInvoice>> | null = null;
  try {
    invoice = await adminCommissionInvoice(invoiceId);
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) redirect("/admin/login");
    invoice = null;
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="فاتورة عمولات"
        meta={invoice ? `${invoice.lines.length} سطر` : undefined}
        action={
          <>
            <Link href={`/print/commission-invoice/${invoiceId}`} target="_blank" className={btnSecondary}>
              طباعة
            </Link>
            <Link href="/admin/commission-invoices" className={btnSecondary}>
              رجوع
            </Link>
          </>
        }
      />
      {invoice ? <InvoiceBody invoice={invoice} /> : <p className="text-sm text-muted">الفاتورة غير موجودة.</p>}
    </div>
  );
}
