import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import {
  adminCustomers,
  adminMessages,
  adminOrders,
  adminSalesReport,
  adminState,
} from "@/lib/api/admin";
import { ApiError } from "@/lib/api/client";
import { PageHeader, SectionTitle, StatusPill, btnPrimary, btnSecondary, orderTone, tableHead, tableWrap, td, th, trHover } from "./ui";

export const instant = false;

export const metadata: Metadata = { title: "نظرة عامة" };

const money = new Intl.NumberFormat("en-GB", { minimumFractionDigits: 3, maximumFractionDigits: 3 });

function dayStart(offsetDays = 0): Date {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  start.setDate(start.getDate() - offsetDays);
  return start;
}

function dateLabel(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("ar-EG-u-nu-latn", { dateStyle: "short", timeStyle: "short" }).format(date);
}

/**
 * The dashboard's home: what happened today, and what needs a person.
 *
 * Every figure is a count the reports already compute; nothing is stored twice.
 * A number that could not be read shows as a dash rather than a zero, so a
 * broken section never looks like a quiet day.
 */
export default async function AdminHome() {
  const state = await adminState();
  if (!state) redirect("/admin/login");
  if (state.setupRequired) redirect("/admin/setup");
  if (!state.signedIn) redirect("/admin/login");

  return (
    <div className="space-y-6">
      <PageHeader
        title={`أهلًا ${state.admin?.firstname ?? ""}`.trim()}
        meta="ملخص المتجر النهاردة، وآخر اللي محتاج متابعة."
        action={
          <>
            <Link href="/admin/products/new" className={btnPrimary}>
              منتج جديد
            </Link>
            <Link href="/admin/reports" className={btnSecondary}>
              التقارير
            </Link>
          </>
        }
      />

      <Suspense fallback={<div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{[0, 1, 2, 3].map((key) => <div key={key} className="h-24 animate-pulse rounded-[var(--radius-card)] border border-line bg-surface" />)}</div>}>
        <Figures />
      </Suspense>

      <Suspense fallback={<div className="h-64 animate-pulse rounded-[var(--radius-card)] border border-line bg-surface" />}>
        <LatestOrders />
      </Suspense>

      <Suspense fallback={null}>
        <TopProducts />
      </Suspense>
    </div>
  );
}

async function Figures() {
  const today = dayStart();
  const week = dayStart(6);
  const month = dayStart(29);

  const read = async <T,>(promise: Promise<T>): Promise<T | null> => {
    try {
      return await promise;
    } catch (error) {
      if (error instanceof ApiError) return null;
      throw error;
    }
  };

  const [todaySales, weekSales, orders, customers, messages] = await Promise.all([
    read(adminSalesReport({ from: today.toISOString(), to: new Date().toISOString() })),
    read(adminSalesReport({ from: week.toISOString(), to: new Date().toISOString() })),
    read(adminOrders({ page: 1 })),
    read(adminCustomers({ page: 1 })),
    read(adminMessages()),
  ]);

  // Every number on this screen is guarded: a report the API answers partially
  // must read as "not available", never as the word undefined.
  const orderRows = Array.isArray(orders?.rows) ? orders.rows : [];
  const pending = orders ? orderRows.filter((order) => order.statusId === 1 || order.statusId === 2) : null;
  const newMessages = messages && Array.isArray(messages.rows) ? messages.rows.length : null;
  const countOf = (report: { orderCount?: number } | null) =>
    report && Number.isFinite(report.orderCount) ? `${report.orderCount} طلب` : "—";

  const cards: { label: string; value: string; hint: string; href?: string }[] = [
    {
      label: "مبيعات النهاردة",
      value: todaySales ? `${money.format(todaySales.total)} ر.ع.` : "—",
      hint: countOf(todaySales),
      href: "/admin/orders",
    },
    {
      label: "مبيعات آخر ٧ أيام",
      value: weekSales ? `${money.format(weekSales.total)} ر.ع.` : "—",
      hint: countOf(weekSales),
      href: "/admin/reports",
    },
    {
      label: "طلبات محتاجة متابعة",
      value: pending === null ? "—" : String(pending.length),
      hint: "قيد الانتظار أو قيد التجهيز",
      href: "/admin/orders?status=1",
    },
    {
      label: "رسائل جديدة",
      value: newMessages === null ? "—" : String(newMessages),
      hint: customers && Number.isFinite(customers.total) ? `عندك ${customers.total} عميل مسجّل` : "من صفحة تواصل معنا",
      href: "/admin/messages",
    },
  ];

  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {cards.map((card) => (
        <Link
          key={card.label}
          href={card.href ?? "/admin"}
          className="rounded-[var(--radius-card)] border border-line bg-surface p-4 transition-colors hover:border-line-strong"
        >
          <p className="text-xs text-muted">{card.label}</p>
          <p className="mt-2 text-2xl font-semibold text-ink">{card.value}</p>
          <p className="mt-1 text-xs text-ink-soft">{card.hint}</p>
        </Link>
      ))}
    </div>
  );
}

async function LatestOrders() {
  let orders = null;
  try {
    orders = await adminOrders({ page: 1 });
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
  }

  const rows = Array.isArray(orders?.rows) ? orders.rows.slice(0, 6) : [];

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between">
        <SectionTitle>آخر الطلبات</SectionTitle>
        <Link href="/admin/orders" className="text-sm text-brand-700 hover:underline">
          كل الطلبات ←
        </Link>
      </div>
      <div className={tableWrap}>
        <table className="w-full text-sm">
          <thead className={tableHead}>
            <tr>
              <th className={th}>الطلب</th>
              <th className={th}>التاريخ</th>
              <th className={th}>العميل</th>
              <th className={th}>الإجمالي</th>
              <th className={th}>الحالة</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td className={`${td} text-muted`} colSpan={5}>
                  مفيش طلبات لسه.
                </td>
              </tr>
            ) : (
              rows.map((order) => (
                <tr key={order.id} className={trHover}>
                  <td className={td}>
                    <Link href={`/admin/orders/${order.id}`} className="font-medium text-brand-700 hover:underline">
                      #{order.id}
                    </Link>
                  </td>
                  <td className={`${td} text-ink-soft`}>{dateLabel(order.dateAdded)}</td>
                  <td className={`${td} text-ink-soft`}>{order.customer || order.email}</td>
                  <td className={td}>{money.format(order.total)} ر.ع.</td>
                  <td className={td}>
                    <StatusPill tone={orderTone(order.statusId, order.statusName)}>{order.statusName}</StatusPill>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

async function TopProducts() {
  let report = null;
  try {
    report = await adminSalesReport({ from: dayStart(29).toISOString(), to: new Date().toISOString() });
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
  }
  const top = report?.topProducts?.slice(0, 5) ?? [];
  if (top.length === 0) return null;

  return (
    <section className="space-y-3">
      <SectionTitle>الأكثر مبيعًا (٣٠ يوم)</SectionTitle>
      <div className={tableWrap}>
        <table className="w-full text-sm">
          <thead className={tableHead}>
            <tr>
              <th className={th}>المنتج</th>
              <th className={th}>الكمية</th>
              <th className={th}>الإجمالي</th>
            </tr>
          </thead>
          <tbody>
            {top.map((product) => (
              <tr key={product.productId} className={trHover}>
                <td className={td}>
                  <Link href={`/admin/products/${product.productId}`} className="text-brand-700 hover:underline">
                    {product.name}
                  </Link>
                </td>
                <td className={`${td} text-ink-soft`}>{product.quantity}</td>
                <td className={td}>{money.format(product.total)} ر.ع.</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
