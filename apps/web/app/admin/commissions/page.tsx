import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { adminCommissions, adminGenerateCommissionInvoices, adminSellers, adminState } from "@/lib/api/admin";
import { EmptyState, ErrorNote, PageHeader, btnPrimary, btnSecondary, input, tableHead, tableWrap, td, th, when } from "../ui";

export const metadata: Metadata = { title: "العمولات" };
export const instant = false;

type Props = { searchParams: Promise<{ storeId?: string; from?: string; to?: string; error?: string }> };

/**
 * العمولات, in the old screen's own columns: the order line, the shop, the
 * percentage, the fixed part, the shipping commission and the total, over a
 * date range and one shop at a time.
 */
export default async function AdminCommissionsPage({ searchParams }: Props) {
  const state = await adminState();
  if (!state) redirect("/admin/login");
  if (state.setupRequired) redirect("/admin/setup");
  if (!state.signedIn) redirect("/admin/login");

  const { storeId, from, to, error } = await searchParams;

  let items: Awaited<ReturnType<typeof adminCommissions>>["items"] = [];
  let stores: Awaited<ReturnType<typeof adminSellers>>["items"] = [];
  let failed = false;
  try {
    const [list, sellers] = await Promise.all([
      adminCommissions({ storeId, from, to }),
      adminSellers({ page: 1 }),
    ]);
    items = list.items;
    stores = sellers.items;
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) redirect("/admin/login");
    failed = true;
  }

  const total = items.reduce((sum, row) => sum + row.commission, 0);

  // The old screen's button beside منقي: the selected commission rows become commission invoices.
  async function generate(formData: FormData) {
    "use server";
    const ids = formData
      .getAll("selected")
      .map((value) => Number(value))
      .filter((value) => Number.isInteger(value) && value > 0);
    if (ids.length === 0) {
      redirect(`/admin/commissions?error=${encodeURIComponent("اختار سطر عمولة واحد على الأقل.")}`);
    }
    try {
      await adminGenerateCommissionInvoices(ids);
    } catch (failure) {
      const message = failure instanceof ApiError ? failure.message : "تعذّر إنشاء الفاتورة.";
      redirect(`/admin/commissions?error=${encodeURIComponent(message)}`);
    }
    redirect("/admin/commission-invoices");
  }

  return (
    <div className="space-y-4">
      <PageHeader title="العمولات" meta={`${items.length} سطر — إجمالي العمولات ${total.toFixed(3)} ر.ع.`} />

      {error ? <ErrorNote>{error}</ErrorNote> : null}

      <form className="flex flex-wrap items-end gap-2" action="/admin/commissions">
        <label className="block">
          <span className="mb-1 block text-xs text-muted">متجر البائع</span>
          <select name="storeId" defaultValue={storeId ?? ""} className={input}>
            <option value="">الكل</option>
            {stores.map((store) => (
              <option key={store.sellerId} value={store.sellerId}>
                {store.store || `بائع ${store.sellerId}`}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="mb-1 block text-xs text-muted">التاريخ من</span>
          <input name="from" type="date" defaultValue={from ?? ""} dir="ltr" className={input} />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs text-muted">التاريخ إلى</span>
          <input name="to" type="date" defaultValue={to ?? ""} dir="ltr" className={input} />
        </label>
        <button type="submit" className={btnSecondary}>
          منقي
        </button>
      </form>

      {failed ? (
        <EmptyState>تعذّر قراءة العمولات الآن. جرّب تحديث الصفحة.</EmptyState>
      ) : items.length === 0 ? (
        <EmptyState>مفيش عمولات في الفترة دي.</EmptyState>
      ) : (
        <form action={generate} className="space-y-2">
        <button type="submit" className={btnPrimary}>
          إنشاء فاتورة
        </button>
        <div className={tableWrap}>
          <table className="w-full text-sm">
            <thead className={tableHead}>
              <tr>
                <th className={th}></th>
                <th className={th}>معرف الطلب</th>
                <th className={th}>اسم المنتج</th>
                <th className={th}>سعر المنتج</th>
                <th className={th}>اسم متجر البائع</th>
                <th className={th}>العمولات</th>
                <th className={th}>العمولات الثابتة</th>
                <th className={th}>عمولة الشحن</th>
                <th className={th}>العمولات</th>
                <th className={th}>تاريخ الإنشاء</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {items.map((row) => (
                <tr key={row.id}>
                  <td className={td}>
                    <input type="checkbox" name="selected" value={row.id} />
                  </td>
                  <td className={td} data-label="معرف الطلب" dir="ltr">{row.orderId}</td>
                  <td className={td} data-label="اسم المنتج">{row.productName}</td>
                  <td className={td} data-label="سعر المنتج" dir="ltr">{row.productPrice.toFixed(3)}</td>
                  <td className={td} data-label="اسم متجر البائع">{row.storeName || "—"}</td>
                  <td className={td} data-label="العمولات" dir="ltr">{row.percent}%</td>
                  <td className={td} data-label="العمولات الثابتة" dir="ltr">{row.fixed.toFixed(3)}</td>
                  <td className={td} data-label="عمولة الشحن" dir="ltr">{row.shipping.toFixed(3)}</td>
                  <td className={td} data-label="العمولات" dir="ltr">{row.commission.toFixed(3)}</td>
                  <td className={td} data-label="تاريخ الإنشاء" dir="ltr">{when(row.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        </form>
      )}
    </div>
  );
}
