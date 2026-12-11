import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { DataUnavailable } from "@/components/store/data-unavailable";
import { parseId } from "@/lib/catalog-load";
import { getSessionCustomerId } from "@/lib/auth/session";
import { logFailure } from "@/lib/log";
import { formatDate, formatPrice } from "@/lib/format";
import { getDefaultLanguage } from "@/lib/queries/languages";
import { getOrderForCustomer } from "@/lib/queries/customers";
import type { OrderDetail } from "@/lib/queries/customers";

export const metadata: Metadata = { title: "تفاصيل الطلب" };

// Personalised page: it reads the session cookie and must render per request.
export const instant = false;

type Props = { params: Promise<{ id: string }> };

export default async function OrderPage({ params }: Props) {
  const customerId = await getSessionCustomerId();
  if (customerId === null) redirect("/account/login");

  const orderId = parseId((await params).id);
  if (orderId === null) notFound();

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-8 sm:py-10">
      <Link href="/account/orders" className="text-sm text-brand-700 underline-offset-4 hover:underline">
        → كل الطلبات
      </Link>
      <div className="mt-4">
        <Suspense fallback={<Skeleton className="h-64 w-full rounded-[var(--radius-card)]" />}>
          <OrderSection customerId={customerId} orderId={orderId} />
        </Suspense>
      </div>
    </div>
  );
}

async function OrderSection({ customerId, orderId }: { customerId: number; orderId: number }) {
  let order: OrderDetail | null = null;
  try {
    const language = await getDefaultLanguage();
    order = await getOrderForCustomer(customerId, orderId, { languageId: language?.id ?? 1 });
  } catch (error) {
    logFailure("account:order-detail", error);
    return <DataUnavailable section="الطلب" />;
  }

  // An order that belongs to another customer is reported as missing.
  if (!order) notFound();

  return (
    <div className="space-y-6">
      <header className="border-b border-line pb-5">
        <h1 className="text-2xl font-semibold text-ink">طلب #{order.id}</h1>
        <p className="mt-1 text-sm text-muted">
          {formatDate(order.dateAdded)} · {order.statusName}
        </p>
      </header>

      <section className="overflow-x-auto rounded-[var(--radius-card)] border border-line bg-surface">
        <table className="w-full text-sm">
          <thead className="bg-canvas text-xs text-muted">
            <tr>
              <th className="px-4 py-2.5 text-start font-medium">المنتج</th>
              <th className="px-4 py-2.5 text-start font-medium">الكود</th>
              <th className="px-4 py-2.5 text-start font-medium">الكمية</th>
              <th className="px-4 py-2.5 text-start font-medium">السعر</th>
              <th className="px-4 py-2.5 text-start font-medium">الإجمالي</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {order.lines.map((line) => (
              <tr key={line.id}>
                <td className="px-4 py-3">
                  <Link href={`/product/${line.productId}`} className="text-ink hover:text-brand-800">
                    {line.name}
                  </Link>
                </td>
                <td className="px-4 py-3 text-ink-soft">{line.model}</td>
                <td className="px-4 py-3 text-ink-soft">{line.quantity}</td>
                <td className="px-4 py-3 text-ink-soft">{formatPrice(line.price)}</td>
                <td className="px-4 py-3 font-medium text-ink">{formatPrice(line.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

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
            {order.totals.map((total) => (
              <div key={total.title} className="flex items-center justify-between py-1.5">
                <dt className="text-muted">{total.title}</dt>
                <dd className="text-ink-soft">{formatPrice(total.value)}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>
    </div>
  );
}
