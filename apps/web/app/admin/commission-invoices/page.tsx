import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { adminCommissionInvoices, adminSellers, adminState } from "@/lib/api/admin";
import { EmptyState, PageHeader, btnSecondary, input, tableHead, tableWrap, td, th, when } from "../ui";

export const metadata: Metadata = { title: "فواتير العمولات" };
export const instant = false;

type Props = { searchParams: Promise<{ storeId?: string; from?: string; to?: string }> };

/** فواتير العمولات, in the old screen's own columns and filters. */
export default async function AdminCommissionInvoicesPage({ searchParams }: Props) {
  const state = await adminState();
  if (!state) redirect("/admin/login");
  if (state.setupRequired) redirect("/admin/setup");
  if (!state.signedIn) redirect("/admin/login");

  // The old list opens on the last 30 days when the URL carries no dates.
  const { storeId } = await searchParams;
  const today = new Date();
  const isoDay = (date: Date) => date.toISOString().slice(0, 10);
  const from = (await searchParams).from ?? isoDay(new Date(today.getTime() - 30 * 86_400_000));
  const to = (await searchParams).to ?? isoDay(today);

  let items: Awaited<ReturnType<typeof adminCommissionInvoices>>["items"] = [];
  let stores: Awaited<ReturnType<typeof adminSellers>>["items"] = [];
  let failed = false;
  try {
    const [list, sellers] = await Promise.all([
      adminCommissionInvoices({ storeId, from, to }),
      adminSellers({ page: 1 }),
    ]);
    items = list.items;
    stores = sellers.items;
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) redirect("/admin/login");
    failed = true;
  }

  return (
    <div className="space-y-4">
      <PageHeader title="فواتير العمولات" meta={`${items.length} فاتورة`} />

      <form className="flex flex-wrap items-end gap-2" action="/admin/commission-invoices">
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
          <span className="mb-1 block text-xs text-muted">التاريخ الى</span>
          <input name="to" type="date" defaultValue={to ?? ""} dir="ltr" className={input} />
        </label>
        <button type="submit" className={btnSecondary}>
          فلتر
        </button>
      </form>

      {failed ? (
        <EmptyState>تعذّر قراءة الفواتير الآن. جرّب تحديث الصفحة.</EmptyState>
      ) : items.length === 0 ? (
        <EmptyState>مفيش فواتير عمولات.</EmptyState>
      ) : (
        <div className={tableWrap}>
          <table className="w-full text-sm">
            <thead className={tableHead}>
              <tr>
                <th className={th}>هوية صوتية</th>
                <th className={th}>متجر البائع</th>
                <th className={th}>تاريخ الإنشاء</th>
                <th className={th}>عمل</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {items.map((row) => (
                <tr key={row.id}>
                  <td className={td} data-label="هوية صوتية" dir="ltr">{row.id}</td>
                  <td className={td} data-label="متجر البائع">{row.storeName || "—"}</td>
                  <td className={td} data-label="تاريخ الإنشاء" dir="ltr">{when(row.createdAt)}</td>
                  <td className={td} data-label="عمل">
                    <Link href={`/admin/commission-invoices/${row.id}`} className={btnSecondary}>
                      رأي
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
