import type { Metadata } from "next";
import Link from "next/link";
import { getOrderStatusColours, type OrderStatusColours } from "@/lib/api/admin";
import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { adminOrders, adminState, adminStatuses } from "@/lib/api/admin";
import {
  EmptyState,
  ErrorNote,
  MobileRow,
  PageHeader,
  StatusPill,
  btnPrimary,
  btnSecondary,
  input,
  orderTone,
  paymentLabel,
  statusLabel,
  tableHead,
  tableWrap,
  td,
  th,
  trHover,
  when,
} from "../ui";

export const metadata: Metadata = { title: "الطلبات" };
export const instant = false;

type Props = {
  searchParams: Promise<{
    q?: string;
    page?: string;
    status?: string;
    payment?: string;
    total?: string;
    addedOn?: string;
    modifiedOn?: string;
  }>;
};

function money(value: number, currency: string) {
  if (!Number.isFinite(value)) return "—";
  return `${value.toFixed(3)} ${currency === "OMR" ? "ر.ع." : currency || ""}`.trim();
}

function statusName(row: { statusId: number; statusName: string }) {
  return statusLabel(row.statusId, row.statusName);
}

export default async function AdminOrdersPage({ searchParams }: Props) {
  const state = await adminState();
  if (!state) redirect("/admin/login");
  if (state.setupRequired) redirect("/admin/setup");
  if (!state.signedIn) redirect("/admin/login");

  // The old store's own status colours, so a status reads the same way it does there.
  const statusColours: OrderStatusColours = await getOrderStatusColours().catch(() => ({
    enabled: false,
    display: [],
    colours: {},
  }));

  const { q, page, status, payment, total, addedOn, modifiedOn } = await searchParams;
  const current = Math.max(1, Number(page ?? "1") || 1);

  let data: { rows: Awaited<ReturnType<typeof adminOrders>>["rows"]; total: number } | null = null;
  let statuses: { id: number; name: string }[] = [];
  let failed = false;
  try {
    [data, statuses] = await Promise.all([
      adminOrders({
        q,
        page: current,
        status,
        payment,
        total,
        // One day each, the way the old admin filters: the same date on both ends.
        from: addedOn,
        to: addedOn,
        modifiedFrom: modifiedOn,
        modifiedTo: modifiedOn,
      }),
      adminStatuses().catch(() => []),
    ]);
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) redirect("/admin/login");
    failed = true;
  }

  const perPage = 25;
  const pages = data ? Math.max(1, Math.ceil(data.total / perPage)) : 1;
  const rows = data?.rows ?? [];

  return (
    <div className="space-y-4">
      <PageHeader
        title="الطلبات"
        meta={data ? `${data.total} طلب` : "—"}
        action={
          <form action="/admin/orders" className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
            <input
              name="q"
              defaultValue={q ?? ""}
              placeholder="رقم الطلب أو اسم العميل أو بريده"
              className={`${input} sm:w-64`}
            />
            <select name="status" defaultValue={status ?? ""} className={`${input} sm:w-44`}>
              <option value="">كل الحالات</option>
              <option value="0">قيد الانتظار (بدون حالة مسجّلة)</option>
              {statuses.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {entry.name}
                </option>
              ))}
            </select>
            <select name="payment" defaultValue={payment ?? ""} className={`${input} sm:w-40`}>
              <option value="">كل طرق الدفع</option>
              <option value="thawani">أونلاين بالبطاقة (تواني)</option>
              <option value="cod">عند الاستلام</option>
              <option value="bank_transfer">تحويل بنكي</option>
              <option value="tap">بطاقة (Tap)</option>
            </select>
            <input
              name="total"
              defaultValue={total ?? ""}
              placeholder="الإجمالي"
              inputMode="decimal"
              className={`${input} sm:w-28`}
            />
            <label className="flex items-center gap-1 text-xs text-muted">
              أُضيف في
              <input type="date" name="addedOn" defaultValue={addedOn ?? ""} className={`${input} sm:w-40`} />
            </label>
            <label className="flex items-center gap-1 text-xs text-muted">
              عُدّل في
              <input type="date" name="modifiedOn" defaultValue={modifiedOn ?? ""} className={`${input} sm:w-40`} />
            </label>
            <button type="submit" className={btnSecondary}>
              بحث
            </button>
          </form>
        }
      />

      {failed ? <ErrorNote>تعذّر تحميل الطلبات. جرّب تحديث الصفحة.</ErrorNote> : null}

      {data && rows.length === 0 ? (
        <EmptyState>
          {q || status || payment ? "مفيش طلبات مطابقة للفلتر ده." : "مفيش طلبات لسه."}
        </EmptyState>
      ) : null}

      {rows.length > 0 ? (
        <>
          <ul className="grid gap-2 md:hidden">
            {rows.map((row) => (
              <MobileRow
                key={row.id}
                href={`/admin/orders/${row.id}`}
                title={`طلب ${row.id}`}
                right={money(row.total, row.currencyCode)}
                fields={[
                  { label: "العميل", value: row.customer || "—" },
                  { label: "التاريخ", value: <span dir="ltr">{when(row.dateAdded)}</span> },
                  { label: "الدفع", value: paymentLabel(row.paymentCode, row.paymentMethod) },
                  { label: "آخر تعديل", value: <span dir="ltr">{when(row.dateModified)}</span> },
                  {
                    label: "الحالة",
                    value: (
                      <StatusPill tone={orderTone(row.statusId, row.statusName)} colors={statusColours.colours[String(row.statusId)]}>
                        {statusName(row)}
                      </StatusPill>
                    ),
                  },
                ]}
              />
            ))}
          </ul>

          <div className={`hidden md:block ${tableWrap}`}>
            <table className="w-full text-sm">
              <thead className={tableHead}>
                <tr>
                  <th className={th}>رقم الطلب</th>
                  <th className={th}>العميل</th>
                  <th className={th}>الحالة</th>
                  <th className={`${th} text-start`}>الاجمالي</th>
                  <th className={th}>تاريخ الاضافة</th>
                  <th className={th}>تاريخ التعديل</th>
                  <th className={`${th} w-16`}>تحرير</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map((row) => (
                  <tr key={row.id} className={trHover}>
                    <td className={`${td} font-medium text-brand-700`} data-label="رقم الطلب">{row.id}</td>
                    <td className={td} data-label="العميل">
                      <span className="block text-ink">{row.customer || "—"}</span>
                      <span className="block text-xs text-muted">{row.email}</span>
                    </td>
                    <td className={td} data-label="الحالة">
                      <StatusPill tone={orderTone(row.statusId, row.statusName)} colors={statusColours.colours[String(row.statusId)]}>{statusName(row)}</StatusPill>
                    </td>
                    <td className={`${td} whitespace-nowrap font-medium text-ink`} data-label="الاجمالي">
                      {money(row.total, row.currencyCode)}
                    </td>
                    <td className={`${td} whitespace-nowrap text-xs text-ink-soft`} dir="ltr" data-label="تاريخ الاضافة">{when(row.dateAdded)}</td>
                    <td className={`${td} whitespace-nowrap text-xs text-ink-soft`} dir="ltr" data-label="تاريخ التعديل">{when(row.dateModified)}</td>
                    <td className={td} data-label="تحرير">
                      <Link href={`/admin/orders/${row.id}`} className="text-xs text-brand-700 hover:underline">
                        عرض
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : null}

      {pages > 1 ? (
        <div className="flex items-center justify-between text-sm text-ink-soft">
          <span className="text-xs text-muted">
            صفحة {current} من {pages}
          </span>
          <div className="flex gap-2">
            {current > 1 ? (
              <Link className={btnSecondary} href={`/admin/orders?${new URLSearchParams({ ...(q ? { q } : {}), ...(status ? { status } : {}), ...(payment ? { payment } : {}),
                    ...(total ? { total } : {}),
                    ...(addedOn ? { addedOn } : {}),
                    ...(modifiedOn ? { modifiedOn } : {}), page: String(current - 1) }).toString()}`}>
                السابق
              </Link>
            ) : null}
            {current < pages ? (
              <Link className={btnPrimary} href={`/admin/orders?${new URLSearchParams({ ...(q ? { q } : {}), ...(status ? { status } : {}), ...(payment ? { payment } : {}),
                    ...(total ? { total } : {}),
                    ...(addedOn ? { addedOn } : {}),
                    ...(modifiedOn ? { modifiedOn } : {}), page: String(current + 1) }).toString()}`}>
                التالي
              </Link>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
