import { LocaleLink } from "@/lib/i18n/link";
import { Price } from "./price";
import { Badge } from "@/components/ui/badge";
import { formatDate } from "@/lib/format";
import type { OrderDetail } from "@yiti/shared";

/** One order: status, lines and totals. Presentational only. */
export function OrderDetailView({ order }: { order: OrderDetail }) {
  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-3 border-b border-line pb-5">
        <div>
          <h1 className="text-2xl font-semibold text-ink">طلب رقم {order.id}</h1>
          <p className="mt-1 text-sm text-muted">
            {formatDate(order.dateAdded)} · {order.itemCount} منتج
          </p>
        </div>
        <Badge tone={order.statusId > 0 ? "brand" : "neutral"}>{order.statusName}</Badge>
      </header>

      {/* Lines: a table on wide screens, cards on phones. */}
      <section className="hidden overflow-x-auto rounded-[var(--radius-card)] border border-line bg-surface sm:block">
        <table className="w-full min-w-[620px] text-sm">
          <thead className="bg-canvas text-xs text-muted">
            <tr>
              <th className="whitespace-nowrap px-4 py-2.5 text-start font-medium">المنتج</th>
              <th className="whitespace-nowrap px-4 py-2.5 text-start font-medium">الكود</th>
              <th className="whitespace-nowrap px-4 py-2.5 text-start font-medium">الكمية</th>
              <th className="whitespace-nowrap px-4 py-2.5 text-start font-medium">السعر</th>
              <th className="whitespace-nowrap px-4 py-2.5 text-start font-medium">الإجمالي</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {order.lines.map((line) => (
              <tr key={line.id}>
                <td className="px-4 py-3">
                  <LocaleLink href={`/product/${line.productId}`} className="text-ink hover:text-brand-800">
                    {line.name}
                  </LocaleLink>
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-ink-soft">{line.model}</td>
                <td className="whitespace-nowrap px-4 py-3 text-ink-soft">{line.quantity}</td>
                <td className="whitespace-nowrap px-4 py-3 text-ink-soft"><Price value={line.price} /></td>
                <td className="whitespace-nowrap px-4 py-3 font-medium text-ink"><Price value={line.total} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <ul className="space-y-3 sm:hidden">
        {order.lines.map((line) => (
          <li key={line.id} className="rounded-[var(--radius-card)] border border-line bg-surface p-4">
            <LocaleLink href={`/product/${line.productId}`} className="text-sm font-medium text-ink">
              {line.name}
            </LocaleLink>
            {line.model ? <p className="mt-0.5 text-xs text-muted">كود: {line.model}</p> : null}
            <div className="mt-2 flex items-center justify-between text-sm">
              <span className="text-ink-soft">
                {line.quantity} × <Price value={line.price} />
              </span>
              <span className="font-semibold text-brand-800"><Price value={line.total} /></span>
            </div>
          </li>
        ))}
      </ul>

      <section className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-[var(--radius-card)] border border-line bg-surface p-4 text-sm">
          <h2 className="text-sm font-semibold text-ink">بيانات التوصيل</h2>
          <p className="mt-2 text-ink-soft">
            {order.firstname} {order.lastname}
          </p>
          <p className="text-ink-soft" dir="ltr">
            {order.telephone}
          </p>
          <p className="text-ink-soft">{order.email}</p>
          {order.shippingMethod ? <p className="mt-2 text-xs text-muted">{order.shippingMethod}</p> : null}
          {order.paymentMethod ? <p className="text-xs text-muted">{order.paymentMethod}</p> : null}
        </div>

        <div className="rounded-[var(--radius-card)] border border-line bg-surface p-4">
          <h2 className="text-sm font-semibold text-ink">الإجماليات</h2>
          <dl className="mt-2 divide-y divide-line text-sm">
            {order.totals.map((total) => {
              const isGrandTotal = total.title === "الإجمالي";
              return (
                <div key={total.title} className="flex items-center justify-between py-1.5">
                  <dt className={isGrandTotal ? "font-semibold text-ink" : "text-muted"}>
                    {total.title}
                  </dt>
                  <dd className={isGrandTotal ? "font-semibold text-brand-800" : "text-ink-soft"}>
                    <Price value={total.value} />
                  </dd>
                </div>
              );
            })}
          </dl>
        </div>
      </section>
    </div>
  );
}
