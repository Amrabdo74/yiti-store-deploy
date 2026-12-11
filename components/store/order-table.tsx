import Link from "next/link";
import { formatDate, formatPrice } from "@/lib/format";
import type { OrderSummary } from "@/lib/queries/customers";

/** Order list table, shared by the account overview and the orders page. */
export function OrderTable({ orders }: { orders: OrderSummary[] }) {
  return (
    <div className="overflow-x-auto rounded-[var(--radius-card)] border border-line bg-surface">
      <table className="w-full text-sm">
        <thead className="bg-canvas text-xs text-muted">
          <tr>
            <th className="px-4 py-2.5 text-start font-medium">رقم الطلب</th>
            <th className="px-4 py-2.5 text-start font-medium">التاريخ</th>
            <th className="px-4 py-2.5 text-start font-medium">الحالة</th>
            <th className="px-4 py-2.5 text-start font-medium">القطع</th>
            <th className="px-4 py-2.5 text-start font-medium">الإجمالي</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {orders.map((order) => (
            <tr key={order.id}>
              <td className="px-4 py-3">
                <Link href={`/account/orders/${order.id}`} className="font-medium text-brand-700 hover:underline">
                  #{order.id}
                </Link>
              </td>
              <td className="px-4 py-3 text-ink-soft">{formatDate(order.dateAdded)}</td>
              <td className="px-4 py-3 text-ink-soft">{order.statusName}</td>
              <td className="px-4 py-3 text-ink-soft">{order.itemCount}</td>
              <td className="px-4 py-3 font-medium text-ink">{formatPrice(order.total)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
