import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { LocaleLink } from "@/lib/i18n/link";
import { Price } from "@/components/store/price";
import { Skeleton } from "@/components/ui/skeleton";
import { DataUnavailable } from "@/components/store/data-unavailable";
import { ClearCart } from "@/components/store/clear-cart";
import { buttonClasses } from "@/components/ui/button";
import { getOrderForCustomer } from "@/lib/api/customers";
import { getLocale, getT } from "@/lib/i18n/server";
import { translator } from "@/lib/i18n/dictionaries";
import { normalizeLocale } from "@/lib/i18n/config";
import { canonicalFor } from "@/lib/seo";
import { logFailure } from "@/lib/log";
import { getSessionCustomerId } from "@/lib/session";
import type { OrderDetail } from "@yiti/shared";

export const instant = false;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const locale = normalizeLocale((await params).locale);
  return {
    title: translator(locale)("تم استلام طلبك"),
    robots: { index: false, follow: false },
    alternates: { canonical: canonicalFor(locale, "/checkout/success") },
  };
}

type Props = { searchParams: Promise<{ order?: string }> };

/**
 * The page a shopper lands on the moment an order is placed.
 *
 * The old store showed its own success page with the order number; this one says
 * the same, and it is also where the cart is emptied, because the order was
 * placed by the server and the cart lives in this browser.
 */
export default async function CheckoutSuccessPage({ searchParams }: Props) {
  const t = await getT();
  const locale = await getLocale();
  const orderId = Number((await searchParams).order ?? "0");

  const customerId = await getSessionCustomerId();
  // A guest's order is opened with the token it was placed with, not this page.
  if (customerId === null) redirect(locale === "en" ? "/en/account/login" : "/account/login");

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-10 sm:py-14">
      <ClearCart />
      <div className="rounded-[var(--radius-card)] border border-line bg-surface p-6 text-center sm:p-8">
        <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-brand-50 text-brand-700">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="size-6">
            <path d="m5 13 4 4L19 7" />
          </svg>
        </span>
        <h1 className="mt-4 text-xl font-semibold text-ink sm:text-2xl">{t("تم استلام طلبك")}</h1>
        <p className="mt-2 text-sm text-muted">{t("وصلنا طلبك وهنبدأ تجهيزه. رقم الطلب في الإيميل كمان.")}</p>

        <Suspense fallback={<Skeleton className="mx-auto mt-6 h-24 w-full rounded-[var(--radius-card)]" />}>
          <OrderRecap orderId={Number.isInteger(orderId) && orderId > 0 ? orderId : null} />
        </Suspense>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <LocaleLink href="/account/orders" className={buttonClasses({ variant: "outline", size: "sm" })}>
            {t("كل الطلبات")}
          </LocaleLink>
          <LocaleLink href="/products" className={buttonClasses({ variant: "primary", size: "sm" })}>
            {t("تصفّح المنتجات")}
          </LocaleLink>
        </div>
      </div>
    </div>
  );
}

async function OrderRecap({ orderId }: { orderId: number | null }) {
  const t = await getT();
  const locale = await getLocale();

  if (orderId === null) return null;

  let order: OrderDetail | null = null;
  try {
    order = await getOrderForCustomer(orderId);
  } catch (error) {
    logFailure("checkout:success", error);
    return <DataUnavailable section={t("الطلب")} />;
  }
  if (!order) return null;

  return (
    <div className="mt-6 space-y-3 rounded-[var(--radius-card)] border border-line bg-canvas p-4 text-start">
      <p className="flex items-center justify-between text-sm">
        <span className="text-muted">{t("رقم الطلب")}</span>
        <span className="font-semibold text-ink" dir="ltr">#{order.id}</span>
      </p>
      <p className="flex items-center justify-between text-sm">
        <span className="text-muted">{t("الإجمالي")}</span>
        <span className="font-semibold text-brand-800"><Price value={order.total} locale={locale} /></span>
      </p>
      <p className="flex items-center justify-between text-sm">
        <span className="text-muted">{t("طريقة الدفع")}</span>
        <span className="text-ink-soft">{order.paymentMethod || t("الدفع عند الاستلام")}</span>
      </p>
      <LocaleLink
        href={`/account/orders/${order.id}/invoice`}
        className="mt-1 inline-block text-sm font-medium text-brand-700 hover:underline"
      >
        {t("اعرض الفاتورة")}
      </LocaleLink>
    </div>
  );
}
