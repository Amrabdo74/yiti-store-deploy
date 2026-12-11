import type { Metadata } from "next";
import { translator } from "@/lib/i18n/dictionaries";
import { normalizeLocale } from "@/lib/i18n/config";
import { LocaleLink } from "@/lib/i18n/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { DataUnavailable } from "@/components/store/data-unavailable";
import { EmptyState } from "@/components/store/empty-state";
import { buttonClasses } from "@/components/ui/button";
import { OrderTable } from "@/components/store/order-table";
import { getSessionCustomerId } from "@/lib/session";
import { logFailure } from "@/lib/log";
import { listOrdersForCustomer } from "@/lib/api/customers";
import type { OrderSummary } from "@yiti/shared";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const t = translator(normalizeLocale((await params).locale));
  return { title: t("طلباتي") };
}

// Personalised page: it reads the session cookie and must render per request.
export const instant = false;

export default async function OrdersPage({ params }: { params: Promise<{ locale: string }> }) {
  const t = translator(normalizeLocale((await params).locale));
  const customerId = await getSessionCustomerId();
  if (customerId === null) redirect("/account/login");

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-8 sm:py-10">
      <h1 className="text-2xl font-semibold text-ink">{t("طلباتي")}</h1>
      <p className="mt-1 text-sm text-muted">{t("كل الطلبات المسجّلة على حسابك.")}</p>

      <div className="mt-6">
        <Suspense fallback={<Skeleton className="h-40 w-full rounded-[var(--radius-card)]" />}>
          <OrdersSection />
        </Suspense>
      </div>
    </div>
  );
}

async function OrdersSection() {
  let orders: OrderSummary[] | null = null;
  try {
    orders = await listOrdersForCustomer({ limit: 50 });
  } catch (error) {
    logFailure("account:orders", error);
    return <DataUnavailable section="الطلبات" />;
  }

  if (orders.length === 0) {
    return (
      <EmptyState
        title="مفيش طلبات"
        description="مفيش طلبات مسجّلة على الحساب ده."
        action={
          <LocaleLink href="/products" className={buttonClasses({ size: "sm", variant: "outline" })}>
            تصفّح المنتجات
          </LocaleLink>
        }
      />
    );
  }

  return <OrderTable orders={orders} />;
}
