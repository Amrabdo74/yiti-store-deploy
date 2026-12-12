import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { LocaleLink } from "@/lib/i18n/link";
import { Price } from "@/components/store/price";
import { Skeleton } from "@/components/ui/skeleton";
import { DataUnavailable } from "@/components/store/data-unavailable";
import { getOrderForCustomer } from "@/lib/api/customers";
import { parseId } from "@/lib/catalog-load";
import { getLocale, getT } from "@/lib/i18n/server";
import { translator } from "@/lib/i18n/dictionaries";
import { normalizeLocale } from "@/lib/i18n/config";
import { formatDate } from "@/lib/format";
import { logFailure } from "@/lib/log";
import { getSessionCustomerId } from "@/lib/session";
import { siteConfig } from "@/lib/site";
import type { OrderDetail } from "@yiti/shared";

export const instant = false;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const locale = normalizeLocale((await params).locale);
  return {
    title: translator(locale)("الفاتورة"),
    robots: { index: false, follow: false },
  };
}

type Props = { params: Promise<{ id: string }> };

/** The order as a printable invoice, the way the old store's order page printed. */
export default async function InvoicePage({ params }: Props) {
  const customerId = await getSessionCustomerId();
  if (customerId === null) redirect("/account/login");

  const orderId = parseId((await params).id);
  if (orderId === null) notFound();

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:py-10">
      <div className="flex items-center justify-between gap-3 print:hidden">
        <LocaleLink href={`/account/orders/${orderId}`} className="text-sm text-brand-700 hover:underline">
          → {translator(await getLocale())("تفاصيل الطلب")}
        </LocaleLink>
      </div>
      <Suspense fallback={<Skeleton className="mt-4 h-72 w-full rounded-[var(--radius-card)]" />}>
        <Invoice orderId={orderId} />
      </Suspense>
    </div>
  );
}

async function Invoice({ orderId }: { orderId: number }) {
  const t = await getT();
  const locale = await getLocale();

  let order: OrderDetail | null = null;
  try {
    order = await getOrderForCustomer(orderId);
  } catch (error) {
    logFailure("account:invoice", error);
    return <DataUnavailable section={t("الفاتورة")} />;
  }
  if (!order) return <DataUnavailable section={t("الفاتورة")} />;

  return (
    <article className="mt-4 rounded-[var(--radius-card)] border border-line bg-surface p-6">
      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-4">
        <div>
          <p className="text-lg font-semibold text-ink">{t("فاتورة")}</p>
          <p className="mt-1 text-sm text-muted">
            {t("رقم الطلب")} <span dir="ltr" className="font-medium text-ink">#{order.id}</span>
          </p>
          <p className="text-sm text-muted">{formatDate(order.dateAdded, locale)}</p>
        </div>
        <div className="text-sm text-ink-soft">
          <p className="font-semibold text-ink">{siteConfig.name}</p>
          <p>{siteConfig.contact.addressLine}</p>
          <p>
            {t(siteConfig.contact.country)} - {t(siteConfig.contact.city)}
          </p>
          <p dir="ltr">{siteConfig.contact.phoneDisplay}</p>
        </div>
      </header>

      <section className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
        <div>
          <p className="text-xs text-muted">{t("العميل")}</p>
          <p className="mt-1 text-ink">{`${order.firstname} ${order.lastname}`.trim()}</p>
          <p className="text-ink-soft" dir="ltr">{order.email}</p>
          <p className="text-ink-soft" dir="ltr">{order.telephone}</p>
        </div>
        <div>
          <p className="text-xs text-muted">{t("طريقة الدفع")}</p>
          <p className="mt-1 text-ink-soft">{order.paymentMethod || t("الدفع عند الاستلام")}</p>
          <p className="mt-2 text-xs text-muted">{t("الشحن")}</p>
          <p className="text-ink-soft">{order.shippingMethod || "—"}</p>
        </div>
      </section>

      <table className="mt-6 w-full table-fixed text-sm">
        <thead className="border-y border-line bg-canvas text-xs text-ink-soft">
          <tr>
            <th className="w-[58%] px-3 py-2 text-start font-medium">{t("المنتج")}</th>
            <th className="px-3 py-2 text-start font-medium">{t("الكمية")}</th>
            <th className="px-3 py-2 text-start font-medium">{t("السعر")}</th>
            <th className="px-3 py-2 text-start font-medium">{t("الإجمالي")}</th>
          </tr>
        </thead>
        <tbody>
          {order.lines.map((line) => (
            <tr key={line.id} className="border-b border-line/60">
              <td className="px-3 py-2 align-top text-ink">
                <span className="block break-words">{line.name}</span>
                {line.model ? <span className="mt-0.5 block break-words text-xs text-muted">{line.model}</span> : null}
              </td>
              <td className="px-3 py-2 align-top text-ink-soft">{line.quantity}</td>
              <td className="px-3 py-2 align-top text-ink-soft"><Price value={line.price} locale={locale} /></td>
              <td className="px-3 py-2 align-top text-ink"><Price value={line.total} locale={locale} /></td>
            </tr>
          ))}
        </tbody>
      </table>

      <dl className="mt-4 ms-auto w-full max-w-xs space-y-2 text-sm">
        {order.totals.map((row) => (
          <div key={row.title} className="flex items-center justify-between">
            <dt className="text-muted">{row.title}</dt>
            <dd className="text-ink-soft"><Price value={row.value} locale={locale} /></dd>
          </div>
        ))}
      </dl>
    </article>
  );
}
