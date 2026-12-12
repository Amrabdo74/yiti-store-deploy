import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { adminCustomers, adminDashboard, adminOrders, adminState, type AdminOrderRow } from "@/lib/api/admin";
import { ApiError } from "@/lib/api/client";
import { orderTone, statusLabel, tableHead, tableWrap, td, th, trHover } from "./ui";

export const metadata: Metadata = { title: "لوحة التحكم" };
export const instant = false;

type Props = { searchParams: Promise<{ range?: string }> };

const RANGES = [
  { key: "day", label: "اليوم" },
  { key: "week", label: "هذا الاسبوع" },
  { key: "month", label: "هذا الشهر" },
  { key: "year", label: "هذا العام" },
];

/** 3111 reads as 3.1K, the way the old dashboard writes a big count. */
function compact(value: number): string {
  if (!Number.isFinite(value)) return "—";
  if (value >= 1000) {
    const short = value / 1000;
    return `${short >= 10 ? Math.round(short) : short.toFixed(1)}K`;
  }
  return String(value);
}

function amount(value: number): string {
  if (!Number.isFinite(value)) return "—";
  return `${value.toFixed(3)} OMR`;
}

/** dd/mm/yyyy, as the old dashboard prints an order's date. */
function dayMonthYear(iso: string): string {
  const value = new Date(iso);
  if (Number.isNaN(value.getTime())) return "—";
  const day = String(value.getDate()).padStart(2, "0");
  const month = String(value.getMonth() + 1).padStart(2, "0");
  return `${day}/${month}/${value.getFullYear()}`;
}

function stamp(iso: string): string {
  const value = new Date(iso);
  if (Number.isNaN(value.getTime())) return "—";
  const time = value.toTimeString().slice(0, 8);
  return `${dayMonthYear(iso)} ${time}`;
}

/** The event words the old dashboard uses, from the key the store records. */
function eventText(key: string): string {
  if (key === "register") return "سجّل حساب جديد.";
  if (key === "forgotten") return "طلب كلمة مرور جديدة.";
  if (key === "login") return "قام بتسجيل الدخول.";
  return key;
}

const CARD = "rounded-[var(--radius-card)] border border-line bg-surface px-4 py-5 text-center shadow-[0_1px_2px_rgba(16,24,40,0.05)]";
const PANEL = "overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface";
const PANEL_HEAD =
  "flex items-center justify-between gap-2 bg-brand-700 px-3 py-2 text-sm font-medium text-white";

export default async function AdminHome({ searchParams }: Props) {
  const state = await adminState();
  if (!state) redirect("/admin/login");
  if (state.setupRequired) redirect("/admin/setup");
  if (!state.signedIn) redirect("/admin/login");

  const { range } = await searchParams;
  const active = RANGES.some((entry) => entry.key === range) ? range : "month";

  const read = async <T,>(promise: Promise<T>): Promise<T | null> => {
    try {
      return await promise;
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) redirect("/admin/login");
      return null;
    }
  };

  const [dashboard, list] = await Promise.all([
    read(adminDashboard(active)),
    read(adminOrders({ page: 1 })),
  ]);
  const data = dashboard;
  const orders: AdminOrderRow[] = (list?.rows ?? []).slice(0, 10);

  // Until the service answers the dashboard read, the two counts it can still
  // give us come from the lists themselves, so the cards are never all dashes.
  const customerList = data ? null : await read(adminCustomers({ page: 1 }));

  const cards = [
    { label: "المتواجدون الآن", value: compact(data?.visitorsNow ?? NaN), tone: "bg-danger-100 text-danger-700", icon: "eye" },
    { label: "عدد العملاء", value: compact(data?.customers ?? customerList?.total ?? NaN), tone: "bg-canvas text-ink", icon: "user" },
    { label: "اجمالي المبيعات", value: compact(data?.salesTotal ?? NaN), tone: "bg-info-100 text-info-700", icon: "cash" },
    { label: "اجمالي الطلبات", value: compact(data?.orders ?? list?.total ?? NaN), tone: "bg-brand-50 text-brand-700", icon: "cart" },
    { label: "اجمالي الأقسام", value: compact(data?.categories ?? NaN), tone: "bg-warn-100 text-warn-700", icon: "layers" },
    { label: "اجمالي المنتجات", value: compact(data?.products ?? NaN), tone: "bg-ok-100 text-ok-700", icon: "box" },
  ];

  const chart = data?.chart;
  const peak = chart ? Math.max(1, ...chart.orders, ...chart.customers) : 1;

  return (
    <div className="space-y-5">
      <div>
        <p className="text-xs text-muted">البداية ‹ لوحة التحكم</p>
        <h1 className="mt-1 text-xl font-semibold text-ink">لوحة التحكم</h1>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((card) => (
          <div key={card.label} className={CARD}>
            <span className={`mx-auto flex h-11 w-11 items-center justify-center rounded-full text-lg ${card.tone}`}>
              {card.icon === "eye" ? "◉" : card.icon === "user" ? "☗" : card.icon === "cash" ? "▤" : card.icon === "cart" ? "▣" : card.icon === "layers" ? "≡" : "P"}
            </span>
            <p className="mt-2 text-sm text-ink-soft">{card.label}</p>
            <p className="mt-1 text-2xl font-semibold text-ink">{card.value}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.6fr_1fr]">
        <section className={PANEL}>
          <header className={PANEL_HEAD}>
            <span>الاحصائيات</span>
            <span className="flex items-center gap-1 text-xs">
              {RANGES.map((entry) => (
                <Link
                  key={entry.key}
                  href={`/admin?range=${entry.key}`}
                  className={`rounded px-2 py-0.5 ${active === entry.key ? "bg-white/25" : "hover:bg-white/15"}`}
                >
                  {entry.label}
                </Link>
              ))}
            </span>
          </header>
          <div className="flex items-start gap-4 p-4">
            <div className="min-w-0 flex-1">
              <div className="flex h-48 items-end gap-[3px]">
                {(chart?.days ?? []).map((day, index) => {
                  const ordersHeight = Math.round(((chart?.orders[index] ?? 0) / peak) * 100);
                  const customersHeight = Math.round(((chart?.customers[index] ?? 0) / peak) * 100);
                  return (
                    <div key={day} className="flex min-w-0 flex-1 items-end gap-[1px]" title={`${day}: طلبات ${chart?.orders[index] ?? 0} · عملاء ${chart?.customers[index] ?? 0}`}>
                      <span className="w-1/2 rounded-t bg-ok-700/80" style={{ height: `${Math.max(2, ordersHeight)}%` }} />
                      <span className="w-1/2 rounded-t bg-info-700/80" style={{ height: `${Math.max(2, customersHeight)}%` }} />
                    </div>
                  );
                })}
              </div>
              <div className="mt-2 flex justify-between text-[10px] text-muted">
                <span dir="ltr">{chart?.days[0] ?? ""}</span>
                <span dir="ltr">{chart?.days[chart.days.length - 1] ?? ""}</span>
              </div>
            </div>
            <ul className="shrink-0 space-y-1 text-xs text-ink-soft">
              <li className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-ok-700/80" /> الطلبات</li>
              <li className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-info-700/80" /> العملاء</li>
            </ul>
          </div>
        </section>

        <section className={PANEL}>
          <header className={PANEL_HEAD}>
            <span>آخر الأحداث</span>
          </header>
          <ul className="divide-y divide-line">
            {(data?.activity ?? []).map((event) => (
              <li key={event.id} className="flex items-start gap-2 px-3 py-2.5 text-xs">
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-canvas text-[11px] text-ink-soft">
                  {event.key === "login" ? "☗" : event.key === "forgotten" ? "?" : "＋"}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-ink">{event.customer}</p>
                  <p className="text-muted">{eventText(event.key)}</p>
                  <p className="mt-0.5 text-[11px] text-muted" dir="ltr">{stamp(event.dateAdded)}</p>
                </div>
                <span className="ms-auto mt-1 h-2 w-2 shrink-0 rounded-full bg-ok-700" />
              </li>
            ))}
            {(data?.activity ?? []).length === 0 ? (
              <li className="px-3 py-6 text-center text-xs text-muted">مفيش أحداث لسه.</li>
            ) : null}
          </ul>
        </section>
      </div>

      <section className={PANEL}>
        <header className={PANEL_HEAD}>
          <span>آخر الطلبات</span>
        </header>
        <div className={tableWrap}>
          <table className="w-full">
            <thead className={tableHead}>
              <tr>
                <th className={th}>اسم العميل</th>
                <th className={th}>الحالة</th>
                <th className={th}>تاريخ الطلب</th>
                <th className={th}>الاجمالي</th>
                <th className={th}>تحرير</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {orders.map((row) => (
                <tr key={row.id} className={trHover}>
                  <td className={td} data-label="اسم العميل">
                    <span className="me-1.5 rounded bg-canvas px-1.5 py-0.5 text-[11px] text-muted" dir="ltr">{row.id}</span>
                    <span className="text-ink">{row.customer || "—"}</span>
                  </td>
                  <td className={td} data-label="الحالة">
                    <span
                      className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${
                        orderTone(row.statusId, row.statusName) === "ok"
                          ? "bg-ok-100 text-ok-700"
                          : orderTone(row.statusId, row.statusName) === "danger"
                            ? "bg-danger-100 text-danger-700"
                            : orderTone(row.statusId, row.statusName) === "info"
                              ? "bg-info-100 text-info-700"
                              : "bg-canvas text-ink-soft"
                      }`}
                    >
                      {statusLabel(row.statusId, row.statusName)}
                    </span>
                  </td>
                  <td className={`${td} whitespace-nowrap text-xs text-ink-soft`} dir="ltr" data-label="تاريخ الطلب">{dayMonthYear(row.dateAdded)}</td>
                  <td className={`${td} whitespace-nowrap text-xs text-ink-soft`} dir="ltr" data-label="الاجمالي">{amount(row.total)}</td>
                  <td className={td} data-label="تحرير">
                    <Link href={`/admin/orders/${row.id}`} className="text-brand-700 hover:underline" aria-label={`تحرير الطلب ${row.id}`}>
                      ◉
                    </Link>
                  </td>
                </tr>
              ))}
              {orders.length === 0 ? (
                <tr>
                  <td className="px-3 py-6 text-center text-sm text-muted" colSpan={5}>مفيش طلبات لسه.</td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </section>

      {data ? null : (
        <p className="text-center text-xs text-danger-700">تعذّر قراءة أرقام اللوحة. جرّب تحديث الصفحة.</p>
      )}
    </div>
  );
}
