import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { adminOrder, adminState } from "@/lib/api/admin";
import { siteConfig } from "@/lib/site";
import { PrintButton } from "./print-button";

export const metadata: Metadata = { title: "فاتورة", robots: { index: false, follow: false } };
export const instant = false;

type Props = { params: Promise<{ id: string }> };

function money(value: number) {
  return `${value.toFixed(3)} ر.ع.`;
}

/**
 * The printable order sheet.
 *
 * It is the same data the detail page reads, laid out on one page: the store's
 * own identity, the customer, the lines and the totals. Nothing is invented:
 * the address and the payment method are whatever the order actually carries.
 */
export default async function AdminOrderPrintPage({ params }: Props) {
  const state = await adminState();
  if (!state) redirect("/admin/login");
  if (state.setupRequired) redirect("/admin/setup");
  if (!state.signedIn) redirect("/admin/login");

  const { id } = await params;
  const orderId = Number(id);
  if (!Number.isInteger(orderId) || orderId <= 0) notFound();

  let order: Awaited<ReturnType<typeof adminOrder>> | null = null;
  try {
    order = await adminOrder(orderId);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    if (error instanceof ApiError && error.status === 401) redirect("/admin/login");
    throw error;
  }

  return (
    <div className="mx-auto max-w-3xl bg-white p-6 print:p-0">
      <div className="flex items-start justify-between gap-6 border-b border-line pb-4">
        <div>
          <div className="text-lg font-semibold text-ink">{siteConfig.name}</div>
          <div className="mt-1 text-xs text-muted">
            {siteConfig.contact.addressLine} — {siteConfig.contact.city} — {siteConfig.contact.country}
          </div>
          <div className="text-xs text-muted">
            هاتف: {siteConfig.contact.phoneDisplay} — فاكس: {siteConfig.contact.fax}
          </div>
        </div>
        <div className="text-end text-sm">
          <div className="font-semibold text-ink">طلب #{order.id}</div>
          <div className="text-muted">
            {new Date(order.dateAdded).toISOString().slice(0, 10)}
          </div>
        </div>
      </div>

      <div className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
        <div>
          <div className="text-xs text-muted">العميل</div>
          <div className="mt-1 text-ink">{order.customer || "—"}</div>
          <div className="text-ink-soft">{order.telephone}</div>
          <div className="text-ink-soft">{order.email}</div>
        </div>
        <div>
          <div className="text-xs text-muted">الدفع والشحن</div>
          <div className="mt-1 text-ink-soft">الدفع: {order.paymentMethod || "—"}</div>
          <div className="text-ink-soft">الشحن: {order.shippingMethod || "—"}</div>
          <div className="text-ink-soft">الحالة: {order.statusName || "لم تُحدَّد الحالة"}</div>
        </div>
      </div>

      <table className="mt-5 w-full text-sm">
        <thead>
          <tr className="border-y border-line text-xs text-muted">
            <th className="py-2 text-start font-medium">المنتج</th>
            <th className="py-2 text-start font-medium">الكود</th>
            <th className="py-2 text-start font-medium">الكمية</th>
            <th className="py-2 text-start font-medium">السعر</th>
            <th className="py-2 text-start font-medium">الإجمالي</th>
          </tr>
        </thead>
        <tbody>
          {order.lines.map((line) => (
            <tr key={line.id} className="border-b border-line">
              <td className="py-2 text-ink">
                {line.name}
                {(line.options ?? []).map((option) => (
                  <small key={option.id} className="block text-[11px] text-muted">
                    - {option.name}: {option.value}
                  </small>
                ))}
              </td>
              <td className="py-2 text-ink-soft">{line.model}</td>
              <td className="py-2 text-ink-soft">{line.quantity}</td>
              <td className="py-2 text-ink-soft">{money(line.price)}</td>
              <td className="py-2 text-ink">{money(line.total)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="mt-4 ms-auto w-full max-w-xs space-y-1 text-sm">
        {order.totals.map((total, index) => (
          <div key={`${total.title}-${index}`} className="flex items-center justify-between">
            <span className="text-ink-soft">{total.title}</span>
            <span className="text-ink">{money(total.value)}</span>
          </div>
        ))}
      </div>

      <div className="mt-6 flex items-center justify-between border-t border-line pt-4 print:hidden">
        <Link href={`/admin/orders/${order.id}`} className="text-sm text-brand-700 hover:underline">
          رجوع لتفاصيل الطلب
        </Link>
        <PrintButton />
      </div>
    </div>
  );
}
