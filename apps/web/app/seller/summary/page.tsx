import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { sellerSummaryRequest } from "@/lib/api/vendor";
import { getVendorProfile, vendorToken } from "@/lib/vendor-session";
import { EmptyState, PageHeader, tableHead, tableWrap, td, th } from "../../admin/ui";

export const metadata: Metadata = { title: "ملخص" };
export const instant = false;

function money(value: number) {
  return `${value.toFixed(3)} ر.ع.`;
}

function day(iso: string) {
  const value = new Date(iso);
  if (Number.isNaN(value.getTime())) return "—";
  return `${value.toISOString().slice(0, 10)} ${value.toISOString().slice(11, 16)}`;
}

/**
 * The seller's summary, as the old panel draws it: four totals across the top
 * and the last five orders, commission lines and settlements under them.
 */
export default async function SellerSummaryPage() {
  const profile = await getVendorProfile();
  if (!profile) redirect("/seller/login");
  const token = await vendorToken();
  if (!token) redirect("/seller/login");

  let data: Awaited<ReturnType<typeof sellerSummaryRequest>> | null = null;
  try {
    data = await sellerSummaryRequest(token);
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) redirect("/seller/login");
    throw error;
  }

  const cards = [
    { label: "إجمالي المبيعات", value: data.totalSales, href: "/seller/orders" },
    { label: "المدفوعات المستلمة", value: data.paymentsReceived, href: "/seller/payments" },
    { label: "مدفوعات معلقة", value: data.pendingPayments, href: "/seller/payments" },
    { label: "إجمالي العمولة", value: data.totalCommission, href: "/seller/commissions" },
  ];

  return (
    <>
      <PageHeader title="ملخص" meta="أرقام متجرك وآخر الحركة عليه." />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((card) => (
          <div key={card.label} className="overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface">
            <p className="bg-[#2f9fd0] px-3 py-2 text-center text-xs font-semibold text-white">{card.label}</p>
            <p className="px-3 py-5 text-center text-lg font-semibold text-[#2f9fd0]" dir="ltr">
              {money(card.value)}
            </p>
            <Link href={card.href} className="block bg-[#2f9fd0] px-3 py-1.5 text-center text-xs text-white hover:opacity-90">
              عرض المزيد
            </Link>
          </div>
        ))}
      </div>

      <Panel title="آخر الطلبات" note="آخر 5 سجلات" href="/seller/orders">
        {data.latestOrders.length === 0 ? (
          <EmptyState>مفيش نتائج.</EmptyState>
        ) : (
          <div className={tableWrap}>
            <table className="w-full text-sm">
              <thead className={tableHead}>
                <tr>
                  <th className={th}>رقم الطلب</th>
                  <th className={th}>العميل</th>
                  <th className={th}>الحالة</th>
                  <th className={th}>حالة المتجر</th>
                  <th className={th}>العمولة</th>
                  <th className={th}>الإجمالي</th>
                  <th className={th}>تاريخ الإضافة</th>
                  <th className={th}>آخر تعديل</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {data.latestOrders.map((row) => (
                  <tr key={`${row.orderId}-${row.dateAdded}`}>
                    <td className={td} data-label="رقم الطلب" dir="ltr">{row.orderId}</td>
                    <td className={td} data-label="العميل">{row.customer || "—"}</td>
                    <td className={td} data-label="الحالة">{row.statusName || "—"}</td>
                    <td className={td} data-label="حالة المتجر">{row.adminStatusName || "—"}</td>
                    <td className={td} data-label="العمولة" dir="ltr">{money(row.commission)}</td>
                    <td className={td} data-label="الإجمالي" dir="ltr">{money(row.total)}</td>
                    <td className={td} data-label="تاريخ الإضافة" dir="ltr">{day(row.dateAdded)}</td>
                    <td className={td} data-label="آخر تعديل" dir="ltr">{day(row.dateModified)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <Panel title="آخر العمولات" note="آخر 5 سجلات" href="/seller/commissions">
        {data.latestCommissions.length === 0 ? (
          <EmptyState>مفيش نتائج.</EmptyState>
        ) : (
          <div className={tableWrap}>
            <table className="w-full text-sm">
              <thead className={tableHead}>
                <tr>
                  <th className={th}>رقم الطلب</th>
                  <th className={th}>اسم المنتج</th>
                  <th className={th}>سعر المنتج</th>
                  <th className={th}>العمولة</th>
                  <th className={th}>التاريخ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {data.latestCommissions.map((row) => (
                  <tr key={`${row.orderId}-${row.createdAt}`}>
                    <td className={td} data-label="رقم الطلب" dir="ltr">{row.orderId}</td>
                    <td className={td} data-label="اسم المنتج">{row.productName || "—"}</td>
                    <td className={td} data-label="سعر المنتج" dir="ltr">{money(row.productPrice)}</td>
                    <td className={td} data-label="العمولة" dir="ltr">{money(row.commission)}</td>
                    <td className={td} data-label="التاريخ" dir="ltr">{day(row.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <Panel title="آخر التسويات" note="آخر 5 سجلات" href="/seller/payments">
        {data.latestSettlements.length === 0 ? (
          <EmptyState>مفيش نتائج.</EmptyState>
        ) : (
          <div className={tableWrap}>
            <table className="w-full text-sm">
              <thead className={tableHead}>
                <tr>
                  <th className={th}>رقم العملية</th>
                  <th className={th}>المبلغ</th>
                  <th className={th}>طريقة الدفع</th>
                  <th className={th}>الحالة</th>
                  <th className={th}>التاريخ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {data.latestSettlements.map((row) => (
                  <tr key={row.transactionId}>
                    <td className={td} data-label="رقم العملية" dir="ltr">{row.transactionId || "—"}</td>
                    <td className={td} data-label="المبلغ" dir="ltr">{money(row.amount)}</td>
                    <td className={td} data-label="طريقة الدفع">{row.paymentMode || "—"}</td>
                    <td className={td} data-label="الحالة">{row.status || "—"}</td>
                    <td className={td} data-label="التاريخ" dir="ltr">{day(row.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </>
  );
}

function Panel({
  title,
  note,
  href,
  children,
}: {
  title: string;
  note: string;
  href: string;
  children: ReactNode;
}) {
  return (
    <section className="mt-5 rounded-[var(--radius-card)] border border-line bg-surface">
      <div className="flex items-center justify-between gap-2 border-b border-line px-3 py-2">
        <p className="text-sm font-medium text-ink">
          {title} <span className="text-xs font-normal text-muted">{note}</span>
        </p>
        <Link href={href} className="rounded bg-[#2f9fd0] px-2 py-1 text-xs text-white hover:opacity-90">
          عرض المزيد
        </Link>
      </div>
      {children}
    </section>
  );
}
