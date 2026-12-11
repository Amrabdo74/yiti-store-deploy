import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { adminState, adminVendor } from "@/lib/api/admin";
import { InvoiceForm } from "./invoice-form";
import {
  PageHeader,
  SectionTitle,
  StatusPill,
  btnSecondary,
  tableHead,
  tableWrap,
  td,
  th,
  trHover,
  when,
} from "../../ui";

export const metadata: Metadata = { title: "ملف البائع" };
export const instant = false;

type Props = { params: Promise<{ id: string }> };

function money(value: number) {
  return `${value.toFixed(3)} ر.ع.`;
}

export default async function AdminVendorPage({ params }: Props) {
  const state = await adminState();
  if (!state) redirect("/admin/login");
  if (state.setupRequired) redirect("/admin/setup");
  if (!state.signedIn) redirect("/admin/login");

  const { id } = await params;
  const storeId = Number(id);
  if (!Number.isSafeInteger(storeId) || storeId <= 0) notFound();

  let vendor: Awaited<ReturnType<typeof adminVendor>>;
  try {
    vendor = await adminVendor(storeId);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    if (error instanceof ApiError && error.status === 401) redirect("/admin/login");
    throw error;
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title={vendor.storeName || `متجر #${vendor.storeId}`}
        meta={vendor.owner ? `صاحب المتجر: ${vendor.owner}` : undefined}
        action={<Link href="/admin/vendors" className={btnSecondary}>كل البائعين</Link>}
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-[var(--radius-card)] border border-line bg-surface p-4">
          <SectionTitle>الحالة</SectionTitle>
          <p className="mt-2">
            {vendor.removed ? (
              <StatusPill tone="danger">متشال</StatusPill>
            ) : vendor.published ? (
              <StatusPill tone="ok">منشور</StatusPill>
            ) : (
              <StatusPill tone="warn">مستني موافقة</StatusPill>
            )}
          </p>
        </div>
        <div className="rounded-[var(--radius-card)] border border-line bg-surface p-4">
          <SectionTitle>المنتجات</SectionTitle>
          <p className="mt-2 text-2xl font-semibold text-ink">{vendor.products.toLocaleString("en-OM")}</p>
        </div>
        <div className="rounded-[var(--radius-card)] border border-line bg-surface p-4">
          <SectionTitle>الأوردرات</SectionTitle>
          <p className="mt-2 text-2xl font-semibold text-ink">{vendor.orders.toLocaleString("en-OM")}</p>
        </div>
        <div className="rounded-[var(--radius-card)] border border-line bg-surface p-4">
          <SectionTitle>العمولة المسجلة</SectionTitle>
          <p className="mt-2 text-2xl font-semibold text-ink">
            {vendor.commission === null ? "—" : `${vendor.commission}%`}
          </p>
        </div>
      </div>

      <div className="rounded-[var(--radius-card)] border border-line bg-surface p-4 text-sm">
        <SectionTitle>بيانات المتجر</SectionTitle>
        <dl className="mt-3 grid gap-2 sm:grid-cols-2">
          <div className="flex justify-between gap-3 border-b border-line pb-2">
            <dt className="text-muted">البريد</dt>
            <dd dir="ltr">{vendor.email || "—"}</dd>
          </div>
          <div className="flex justify-between gap-3 border-b border-line pb-2">
            <dt className="text-muted">الهاتف</dt>
            <dd dir="ltr">{vendor.phone || "—"}</dd>
          </div>
          <div className="flex justify-between gap-3 border-b border-line pb-2">
            <dt className="text-muted">المدينة</dt>
            <dd>{vendor.city || "—"}</dd>
          </div>
          <div className="flex justify-between gap-3 border-b border-line pb-2">
            <dt className="text-muted">المنطقة</dt>
            <dd>{vendor.area || "—"}</dd>
          </div>
          <div className="flex justify-between gap-3 border-b border-line pb-2">
            <dt className="text-muted">معرّف البائع</dt>
            <dd dir="ltr">{vendor.sellerId}</dd>
          </div>
          <div className="flex justify-between gap-3 border-b border-line pb-2">
            <dt className="text-muted">اتفتح</dt>
            <dd>{when(vendor.createdAt)}</dd>
          </div>
        </dl>
      </div>

      <div className="rounded-[var(--radius-card)] border border-line bg-surface p-4">
        <SectionTitle>فاتورة العمولة</SectionTitle>
        <p className="mb-3 mt-1 text-xs text-muted">
          بتجمع بنود العمولة اللي لسه ما اتفوترتش للبائع في فاتورة واحدة، بنفس حساب القديم.
        </p>
        <InvoiceForm storeId={vendor.storeId} />
      </div>

      <div>
        <SectionTitle>آخر أوردرات المتجر</SectionTitle>
        {vendor.recentOrders.length === 0 ? (
          <p className="mt-2 text-sm text-muted">مفيش أوردرات لسه.</p>
        ) : (
          <div className={`mt-2 ${tableWrap}`}>
            <table className="w-full text-sm">
              <thead className={tableHead}>
                <tr>
                  <th className={th}>الأوردر</th>
                  <th className={th}>الكمية</th>
                  <th className={th}>الإجمالي</th>
                  <th className={th}>التاريخ</th>
                </tr>
              </thead>
              <tbody>
                {vendor.recentOrders.map((order) => (
                  <tr key={`${order.orderId}-${order.createdAt}`} className={trHover}>
                    <td className={td}>
                      <Link href={`/admin/orders/${order.orderId}`} className="text-brand-800 hover:underline">
                        #{order.orderId}
                      </Link>
                    </td>
                    <td className={td}>{order.quantity}</td>
                    <td className={td}>{money(order.total)}</td>
                    <td className={td}>{when(order.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
