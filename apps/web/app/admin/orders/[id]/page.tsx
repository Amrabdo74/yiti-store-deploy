import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { adminChangeStatus, adminDeleteOrder, adminEditOrder, adminOrder, adminState, adminStatuses } from "@/lib/api/admin";
import { DeleteOrderButton } from "./delete-order";
import { StatusPill, orderTone, paymentLabel, statusLabel } from "../../ui";

export const metadata: Metadata = { title: "تفاصيل الطلب" };
export const instant = false;

type Props = { params: Promise<{ id: string }> };

function money(value: number) {
  return `${value.toFixed(3)} ر.ع.`;
}

export default async function AdminOrderPage({ params }: Props) {
  const state = await adminState();
  if (!state) redirect("/admin/login");
  if (state.setupRequired) redirect("/admin/setup");
  if (!state.signedIn) redirect("/admin/login");

  const { id } = await params;
  const orderId = Number(id);
  if (!Number.isInteger(orderId) || orderId <= 0) notFound();

  let order: Awaited<ReturnType<typeof adminOrder>> | null = null;
  let statuses: { id: number; name: string }[] = [];
  try {
    [order, statuses] = await Promise.all([adminOrder(orderId), adminStatuses()]);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    if (error instanceof ApiError && error.status === 401) redirect("/admin/login");
    throw error;
  }

  async function editOrder(formData: FormData) {
    "use server";
    try {
      await adminEditOrder(orderId, {
        email: String(formData.get("email") ?? "").trim(),
        telephone: String(formData.get("telephone") ?? "").trim(),
        paymentMethod: String(formData.get("paymentMethod") ?? "").trim(),
        shippingMethod: String(formData.get("shippingMethod") ?? "").trim(),
        comment: String(formData.get("comment") ?? "").trim(),
      });
    } catch (failure) {
      if (failure instanceof ApiError) redirect(`/admin/orders/${orderId}?error=edit`);
      throw failure;
    }
    redirect(`/admin/orders/${orderId}?saved=1`);
  }

  async function removeOrder() {
    "use server";
    try {
      await adminDeleteOrder(orderId);
    } catch (failure) {
      if (failure instanceof ApiError) redirect(`/admin/orders/${orderId}?error=delete`);
      throw failure;
    }
    redirect("/admin/orders?deleted=1");
  }

  async function changeStatus(formData: FormData) {
    "use server";
    const statusId = Number(formData.get("statusId") ?? "0");
    const comment = String(formData.get("comment") ?? "");
    const notify = formData.get("notify") === "on";
    if (!Number.isInteger(statusId) || statusId <= 0) {
      redirect(`/admin/orders/${orderId}?error=status`);
    }
    try {
      await adminChangeStatus(orderId, { statusId, comment, notify });
    } catch (failure) {
      if (failure instanceof ApiError && failure.status === 400) {
        redirect(`/admin/orders/${orderId}?error=status`);
      }
      if (failure instanceof ApiError && failure.status === 403) {
        redirect(`/admin/orders/${orderId}?error=writes`);
      }
      throw failure;
    }
    redirect(`/admin/orders/${orderId}?saved=1`);
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line pb-4">
        <div>
          <h1 className="text-xl font-semibold text-ink">طلب #{order.id}</h1>
          <p className="mt-1 text-sm text-muted">
            {new Date(order.dateAdded).toISOString().slice(0, 16).replace("T", " ")} · {order.customer || "—"} · {order.email}
          </p>
        </div>
        <div className="text-end">
          <div className="text-lg font-semibold text-ink">{money(order.total)}</div>
          <div className="mt-1 flex items-center justify-end gap-2">
            <StatusPill tone={orderTone(order.statusId, order.statusName)}>
              {statusLabel(order.statusId, order.statusName)}
            </StatusPill>
          </div>
          <div className="mt-1 text-sm text-ink-soft">
            الدفع: {paymentLabel(order.paymentCode, order.paymentMethod)}
          </div>
          <div className="mt-1 text-xs text-muted">
            {order.invoiceNo > 0
              ? `فاتورة: ${order.invoicePrefix}${order.invoiceNo}`
              : "لسه مفيش رقم فاتورة — بيتحدد لما الحالة تبقى مكتملة"}
          </div>
        </div>
      </div>

      <section className="overflow-x-auto rounded-[var(--radius-card)] border border-line bg-surface">
        <table className="w-full min-w-[620px] text-sm">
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
                <td className="px-4 py-2.5 text-ink">
                  {line.name}
                  {/* The old order screen prints each option under its product. */}
                  {(line.options ?? []).map((option) => (
                    <small key={option.id} className="block text-xs text-muted">
                      - {option.name}: {option.value}
                    </small>
                  ))}
                </td>
                <td className="px-4 py-2.5 text-ink-soft">{line.model}</td>
                <td className="px-4 py-2.5 text-ink-soft">{line.quantity}</td>
                <td className="whitespace-nowrap px-4 py-2.5 text-ink-soft">{money(line.price)}</td>
                <td className="whitespace-nowrap px-4 py-2.5 font-medium text-ink">{money(line.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <div className="grid gap-4 sm:grid-cols-2">
        <section className="rounded-[var(--radius-card)] border border-line bg-surface p-4">
          <h2 className="text-sm font-semibold text-ink">عنوان التوصيل</h2>
          <div className="mt-3 space-y-1 text-sm text-ink-soft">
            <p className="font-medium text-ink">{order.customer || "—"}</p>
            <p>{order.address || "مفيش عنوان مسجّل على الطلب"}</p>
            <p>{[order.city, order.zone, order.country].filter(Boolean).join(" — ")}</p>
            <p dir="ltr" className="text-end">{order.telephone}</p>
          </div>
        </section>

        <section className="rounded-[var(--radius-card)] border border-line bg-surface p-4">
          <h2 className="text-sm font-semibold text-ink">الإجماليات</h2>
          <dl className="mt-3 space-y-2 text-sm">
            {order.totals.map((total, index) => (
              <div key={`${total.title}-${index}`} className="flex items-center justify-between">
                <dt className="text-ink-soft">{total.title}</dt>
                <dd className="font-medium text-ink">{money(total.value)}</dd>
              </div>
            ))}
          </dl>
        </section>

      </div>

      <section className="rounded-[var(--radius-card)] border border-line bg-surface p-4">
        <h2 className="text-sm font-semibold text-ink">سجل الحالات</h2>
          {order.history.length === 0 ? (
            <p className="mt-3 text-sm text-muted">مفيش تغييرات حالة على الطلب ده لحد الآن.</p>
          ) : (
            <ul className="mt-3 space-y-3 text-sm">
              {order.history.map((entry) => (
                <li key={entry.id} className="border-b border-line pb-2 last:border-0 last:pb-0">
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-ink">{statusLabel(entry.statusId, entry.statusName)}</span>
                    <span className="text-xs text-muted">{new Date(entry.dateAdded).toISOString().slice(0, 16).replace("T", " ")}</span>
                  </div>
                  {entry.comment ? <p className="mt-1 text-ink-soft">{entry.comment}</p> : null}
                </li>
              ))}
          </ul>
        )}
      </section>

      <section className="rounded-[var(--radius-card)] border border-line bg-surface p-4">
        <h2 className="text-sm font-semibold text-ink">تعديل بيانات الطلب</h2>
        <p className="mt-1 text-xs text-muted">
          بيتغيّر في الطلب نفسه بس — حساب العميل والمنتجات والإجماليات ما بتتلمسش.
        </p>
        <form action={editOrder} className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="block text-sm">
            <span className="text-ink-soft">البريد</span>
            <input name="email" defaultValue={order.email} className="mt-1 w-full rounded-[var(--radius-card)] border border-line bg-surface px-3 py-2" />
          </label>
          <label className="block text-sm">
            <span className="text-ink-soft">الهاتف</span>
            <input name="telephone" defaultValue={order.telephone} className="mt-1 w-full rounded-[var(--radius-card)] border border-line bg-surface px-3 py-2" />
          </label>
          <label className="block text-sm">
            <span className="text-ink-soft">طريقة الدفع</span>
            <input name="paymentMethod" defaultValue={order.paymentMethod} className="mt-1 w-full rounded-[var(--radius-card)] border border-line bg-surface px-3 py-2" />
          </label>
          <label className="block text-sm">
            <span className="text-ink-soft">طريقة الشحن</span>
            <input name="shippingMethod" defaultValue={order.shippingMethod} className="mt-1 w-full rounded-[var(--radius-card)] border border-line bg-surface px-3 py-2" />
          </label>
          <label className="block text-sm sm:col-span-2">
            <span className="text-ink-soft">ملاحظة الطلب</span>
            <textarea name="comment" rows={2} defaultValue={order.comment} className="mt-1 w-full rounded-[var(--radius-card)] border border-line bg-surface px-3 py-2" />
          </label>
          <div className="sm:col-span-2">
            <button type="submit" className="rounded-[var(--radius-card)] bg-brand-700 px-4 py-2 text-sm font-medium text-white hover:bg-brand-800">
              حفظ التعديل
            </button>
          </div>
        </form>
      </section>

      <section className="rounded-[var(--radius-card)] border border-line bg-surface p-4">
        <h2 className="text-sm font-semibold text-ink">تغيير الحالة</h2>
        <p className="mt-1 text-xs text-muted">
          كل تغيير بيتسجل في سجل الحالات، وإلغاء الطلب بيرجّع الكميات للمخزون.
        </p>
        <form action={changeStatus} className="mt-3 grid gap-3 sm:grid-cols-[220px_1fr_auto] sm:items-end">
          <label className="block text-sm">
            <span className="text-ink-soft">الحالة</span>
            <select name="statusId" required defaultValue="" className="mt-1 w-full rounded-[var(--radius-card)] border border-line bg-surface px-3 py-2">
              <option value="" disabled>اختر الحالة</option>
              {statuses.map((status) => (
                <option key={status.id} value={status.id}>{status.name}</option>
              ))}
            </select>
          </label>
          <label className="block text-sm">
            <span className="text-ink-soft">ملاحظة (اختياري)</span>
            <input name="comment" maxLength={500} className="mt-1 w-full rounded-[var(--radius-card)] border border-line bg-surface px-3 py-2" />
          </label>
          <div className="flex items-center gap-3 pb-1">
            <label className="flex items-center gap-2 text-sm text-ink-soft">
              <input type="checkbox" name="notify" className="size-4" />
              إشعار العميل
            </label>
            <button type="submit" className="rounded-[var(--radius-card)] bg-brand-700 px-4 py-2 text-sm font-medium text-white hover:bg-brand-800">
              حفظ
            </button>
          </div>
        </form>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
        <Link href="/admin/orders" className="text-sm text-brand-700 hover:underline">رجوع لكل الطلبات</Link>
        <div className="flex items-center gap-2">
          <Link href={`/admin/orders/${order.id}/print`} className="rounded-[var(--radius-card)] border border-line bg-surface px-3 py-2 text-sm hover:bg-canvas">
            فاتورة / طباعة
          </Link>
          <form action={removeOrder}>
            <DeleteOrderButton />
          </form>
        </div>
      </div>
    </div>
  );
}
