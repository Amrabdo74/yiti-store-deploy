import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { adminOrders, adminState } from "@/lib/api/admin";

export const metadata: Metadata = { title: "الطلبات" };
export const instant = false;

type Props = { searchParams: Promise<{ q?: string; page?: string }> };

function money(value: number, currency: string) {
  return `${value.toFixed(3)} ${currency === "OMR" ? "ر.ع." : currency}`;
}

function when(iso: string) {
  return new Date(iso).toISOString().slice(0, 16).replace("T", " ");
}

export default async function AdminOrdersPage({ searchParams }: Props) {
  const state = await adminState();
  if (!state) redirect("/admin/login");
  if (state.setupRequired) redirect("/admin/setup");
  if (!state.signedIn) redirect("/admin/login");

  const { q, page } = await searchParams;
  const current = Math.max(1, Number(page ?? "1") || 1);

  let data: { rows: Awaited<ReturnType<typeof adminOrders>>["rows"]; total: number } | null = null;
  let failed = false;
  try {
    data = await adminOrders({ q, page: current });
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) redirect("/admin/login");
    failed = true;
  }

  const perPage = 25;
  const pages = data ? Math.max(1, Math.ceil(data.total / perPage)) : 1;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-ink">الطلبات</h1>
          <p className="mt-1 text-sm text-muted">{data ? `${data.total} طلب` : "تعذّر قراءة الطلبات"}</p>
        </div>
        <form action="/admin/orders" className="flex items-center gap-2">
          <input
            name="q"
            defaultValue={q ?? ""}
            placeholder="رقم الطلب أو اسم العميل أو بريده"
            className="w-64 rounded-[var(--radius-card)] border border-line bg-surface px-3 py-2 text-sm"
          />
          <button type="submit" className="rounded-[var(--radius-card)] border border-line bg-surface px-3 py-2 text-sm hover:bg-canvas">
            بحث
          </button>
        </form>
      </div>

      {failed ? (
        <p className="rounded-[var(--radius-card)] border border-accent-100 bg-accent-100/40 px-3 py-2 text-sm text-accent-600">
          تعذّر تحميل الطلبات. جرّب تحديث الصفحة.
        </p>
      ) : null}

      <div className="overflow-x-auto rounded-[var(--radius-card)] border border-line bg-surface">
        <table className="w-full min-w-[760px] text-sm">
          <thead className="bg-canvas text-xs text-muted">
            <tr>
              <th className="px-4 py-2.5 text-start font-medium">رقم الطلب</th>
              <th className="px-4 py-2.5 text-start font-medium">التاريخ</th>
              <th className="px-4 py-2.5 text-start font-medium">العميل</th>
              <th className="px-4 py-2.5 text-start font-medium">الإجمالي</th>
              <th className="px-4 py-2.5 text-start font-medium">الدفع</th>
              <th className="px-4 py-2.5 text-start font-medium">الحالة</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {(data?.rows ?? []).map((row) => (
              <tr key={row.id}>
                <td className="px-4 py-2.5">
                  <Link href={`/admin/orders/${row.id}`} className="font-medium text-brand-700 hover:underline">
                    #{row.id}
                  </Link>
                </td>
                <td className="whitespace-nowrap px-4 py-2.5 text-ink-soft">{when(row.dateAdded)}</td>
                <td className="px-4 py-2.5 text-ink-soft">
                  <span className="block text-ink">{row.customer || "—"}</span>
                  <span className="block text-xs text-muted">{row.email}</span>
                </td>
                <td className="whitespace-nowrap px-4 py-2.5 font-medium text-ink">{money(row.total, row.currencyCode)}</td>
                <td className="whitespace-nowrap px-4 py-2.5 text-ink-soft">{row.paymentMethod || "—"}</td>
                <td className="whitespace-nowrap px-4 py-2.5">
                  <span className={row.statusId > 0 ? "text-ink-soft" : "text-muted"}>
                    {row.statusName || "لم تُحدَّد الحالة"}
                  </span>
                </td>
              </tr>
            ))}
            {data && data.rows.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-sm text-muted">
                  مفيش طلبات مطابقة.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>

      {pages > 1 ? (
        <div className="flex items-center justify-between text-sm text-ink-soft">
          <span>صفحة {current} من {pages}</span>
          <div className="flex gap-2">
            {current > 1 ? (
              <Link className="rounded-[var(--radius-card)] border border-line bg-surface px-3 py-1.5" href={`/admin/orders?${new URLSearchParams({ ...(q ? { q } : {}), page: String(current - 1) }).toString()}`}>
                السابق
              </Link>
            ) : null}
            {current < pages ? (
              <Link className="rounded-[var(--radius-card)] border border-line bg-surface px-3 py-1.5" href={`/admin/orders?${new URLSearchParams({ ...(q ? { q } : {}), page: String(current + 1) }).toString()}`}>
                التالي
              </Link>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
