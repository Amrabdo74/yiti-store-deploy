import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { translator } from "@/lib/i18n/dictionaries";
import { normalizeLocale } from "@/lib/i18n/config";
import { getSessionCustomerId } from "@/lib/session";
import { ApiError } from "@/lib/api/client";
import { createReturnRequest, listReturnReasons, listReturns } from "@/lib/api/account";
import { listOrdersForCustomer } from "@/lib/api/customers";
import { formatDate } from "@/lib/format";

export const instant = false;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  return { title: translator(normalizeLocale((await params).locale))("المرتجعات") };
}

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ saved?: string; error?: string }>;
};

export default async function ReturnsPage({ params, searchParams }: Props) {
  const t = translator(normalizeLocale((await params).locale));
  const customerId = await getSessionCustomerId();
  if (customerId === null) redirect("/account/login");
  const { saved, error } = await searchParams;

  const [returns, reasons, orders] = await Promise.all([
    listReturns(),
    listReturnReasons(),
    listOrdersForCustomer({ limit: 20 }),
  ]);

  // The form offers the customer's own orders, and the API checks the order and
  // the product again, so the list here is a convenience and not the guard.
  const orderOptions = orders.map((order) => ({
    id: order.id,
    label: `#${order.id} — ${formatDate(order.dateAdded)}`,
  }));

  async function request(formData: FormData) {
    "use server";
    try {
      await createReturnRequest({
        orderId: Number(formData.get("orderId") ?? "0"),
        productId: Number(formData.get("productId") ?? "0"),
        quantity: Number(formData.get("quantity") ?? "1"),
        opened: formData.get("opened") === "on",
        reasonId: Number(formData.get("reasonId") ?? "0"),
        comment: String(formData.get("comment") ?? "").trim(),
      });
    } catch (failure) {
      if (failure instanceof ApiError) redirect("/account/returns?error=1");
      throw failure;
    }
    redirect("/account/returns?saved=1");
  }

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:py-10">
      <h1 className="text-2xl font-semibold text-ink">{t("المرتجعات")}</h1>
      <p className="mt-1 text-sm text-muted">{t("اطلب إرجاع منتج من طلب سابق، وهنراجعه ونتواصل معاك.")}</p>

      {saved ? (
        <p className="mt-4 rounded-[var(--radius-card)] border border-line bg-surface px-3 py-2 text-sm text-ink-soft">
          {t("وصلنا طلبك، وهنراجعه ونتواصل معاك.")}
        </p>
      ) : null}
      {error ? (
        <p className="mt-4 rounded-[var(--radius-card)] border border-accent-100 bg-accent-100/40 px-3 py-2 text-sm text-accent-600">
          {t("تعذّر إرسال الطلب. راجع بيانات الطلب والمنتج والكمية.")}
        </p>
      ) : null}

      <section className="mt-6 rounded-[var(--radius-card)] border border-line bg-surface p-5">
        <h2 className="text-sm font-semibold text-ink">{t("طلب إرجاع جديد")}</h2>
        {orderOptions.length === 0 ? (
          <p className="mt-2 text-sm text-muted">{t("مفيش طلبات على حسابك تقدر ترجّع منها.")}</p>
        ) : (
          <form action={request} className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="block text-sm">
              <span className="text-ink-soft">{t("الطلب")}</span>
              <select name="orderId" required className="mt-1 w-full rounded-[var(--radius-card)] border border-line bg-surface px-3 py-2">
                <option value="">{t("اختر الطلب")}</option>
                {orderOptions.map((order) => (
                  <option key={order.id} value={order.id}>{order.label}</option>
                ))}
              </select>
            </label>
            <label className="block text-sm">
              <span className="text-ink-soft">{t("رقم المنتج")}</span>
              <input name="productId" type="number" min={1} required className="mt-1 w-full rounded-[var(--radius-card)] border border-line bg-surface px-3 py-2" />
            </label>
            <label className="block text-sm">
              <span className="text-ink-soft">{t("الكمية")}</span>
              <input name="quantity" type="number" min={1} max={99} defaultValue={1} required className="mt-1 w-full rounded-[var(--radius-card)] border border-line bg-surface px-3 py-2" />
            </label>
            <label className="block text-sm">
              <span className="text-ink-soft">{t("السبب")}</span>
              <select name="reasonId" className="mt-1 w-full rounded-[var(--radius-card)] border border-line bg-surface px-3 py-2">
                <option value="0">{t("بدون تحديد")}</option>
                {reasons.map((reason) => (
                  <option key={reason.id} value={reason.id}>{reason.name}</option>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-2 text-sm text-ink-soft sm:col-span-2">
              <input type="checkbox" name="opened" className="size-4" />
              {t("المنتج مفتوح")}
            </label>
            <label className="block text-sm sm:col-span-2">
              <span className="text-ink-soft">{t("تفاصيل إضافية (اختياري)")}</span>
              <textarea name="comment" rows={3} className="mt-1 w-full rounded-[var(--radius-card)] border border-line bg-surface px-3 py-2" />
            </label>
            <div className="sm:col-span-2">
              <button type="submit" className="rounded-[var(--radius-card)] bg-brand-700 px-4 py-2 text-sm font-medium text-white hover:bg-brand-800">
                {t("إرسال طلب الإرجاع")}
              </button>
            </div>
          </form>
        )}
      </section>

      <section className="mt-8">
        <h2 className="text-sm font-semibold text-ink">{t("طلبات الإرجاع السابقة")}</h2>
        {returns.length === 0 ? (
          <p className="mt-2 text-sm text-muted">{t("مفيش طلبات إرجاع لحد الآن.")}</p>
        ) : (
          <ul className="mt-3 space-y-3">
            {returns.map((row) => (
              <li key={row.id} className="rounded-[var(--radius-card)] border border-line bg-surface p-4 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-medium text-ink">{row.product}</span>
                  <span className="text-xs text-muted">{row.statusName || "—"}</span>
                </div>
                <p className="mt-1 text-xs text-muted">
                  طلب #{row.orderId} · كمية {row.quantity} · {formatDate(row.dateAdded)}
                  {row.opened ? " · مفتوح" : ""}
                </p>
                {row.comment ? <p className="mt-1 text-ink-soft">{row.comment}</p> : null}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
