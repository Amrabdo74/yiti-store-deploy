import { LocaleLink } from "@/lib/i18n/link";
import { Price } from "./price";
import { formatDate } from "@/lib/format";
import type { OrderSummary } from "@yiti/shared";

/** Order list table, shared by the account overview and the orders page. */
export function OrderTable({ orders }: { orders: OrderSummary[] }) {
  return (
    <>
      <div className="hidden overflow-x-auto rounded-[var(--radius-card)] border border-line bg-surface sm:block">
      <table className="w-full min-w-[560px] text-sm">
        <thead className="bg-canvas text-xs text-muted">
          <tr>
            <th className="whitespace-nowrap px-4 py-2.5 text-start font-medium">رقم الطلب</th>
            <th className="whitespace-nowrap px-4 py-2.5 text-start font-medium">التاريخ</th>
            <th className="whitespace-nowrap px-4 py-2.5 text-start font-medium">الحالة</th>
            <th className="whitespace-nowrap px-4 py-2.5 text-start font-medium">القطع</th>
            <th className="whitespace-nowrap px-4 py-2.5 text-start font-medium">الإجمالي</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {orders.map((order) => (
            <tr key={order.id}>
              <td className="px-4 py-3">
                <LocaleLink href={`/account/orders/${order.id}`} className="font-medium text-brand-700 hover:underline">
                  #{order.id}
                </LocaleLink>
              </td>
              <td className="whitespace-nowrap px-4 py-3 text-ink-soft">{formatDate(order.dateAdded)}</td>
              <td className="px-4 py-3 text-ink-soft">{order.statusName}</td>
              <td className="px-4 py-3 text-ink-soft">{order.itemCount}</td>
              <td className="px-4 py-3 font-medium text-ink"><Price value={order.total} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>

      <ul className="space-y-3 sm:hidden">
        {orders.map((order) => (
          <li key={order.id} className="rounded-[var(--radius-card)] border border-line bg-surface p-4">
            <div className="flex items-center justify-between">
              <LocaleLink href={`/account/orders/${order.id}`} className="text-sm font-medium text-brand-700">
                طلب رقم {order.id}
              </LocaleLink>
              <span className="text-sm font-semibold text-ink"><Price value={order.total} /></span>
            </div>
            <div className="mt-1.5 flex items-center justify-between text-xs text-muted">
              <span>{formatDate(order.dateAdded)}</span>
              <span>{order.statusName} · {order.itemCount} منتج</span>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
