"use server";

import { revalidatePath } from "next/cache";
import { ApiError } from "@/lib/api/client";
import { adminGenerateCommissionInvoice } from "@/lib/api/admin";

export type InvoiceState = { error?: string; notice?: string };

/** The old dashboard's "generate": one invoice for the seller's unbilled commission. */
export async function generateInvoice(_prev: InvoiceState, formData: FormData): Promise<InvoiceState> {
  const storeId = Number(formData.get("storeId") ?? 0);
  const from = String(formData.get("from") ?? "").trim();
  const to = String(formData.get("to") ?? "").trim();
  if (!Number.isSafeInteger(storeId) || storeId <= 0) return { error: "المتجر مش معروف." };

  try {
    const result = await adminGenerateCommissionInvoice(storeId, {
      from: from || undefined,
      to: to || undefined,
    });
    if (result.lines === 0) return { notice: "مفيش عمولة غير مفوترة في الفترة دي." };
    revalidatePath(`/admin/vendors/${storeId}`);
    return {
      notice: `اتعملت فاتورة #${result.invoiceId} بـ${result.lines} بند، المستحق ${result.totalPayAmount.toFixed(3)} ر.ع.`,
    };
  } catch (error) {
    if (error instanceof ApiError) return { error: error.message };
    return { error: "تعذّر توليد الفاتورة الآن." };
  }
}
