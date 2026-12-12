import type { Metadata } from "next";
import { LocaleLink } from "@/lib/i18n/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { DataUnavailable } from "@/components/store/data-unavailable";
import { parseId } from "@/lib/catalog-load";
import { getSessionCustomerId } from "@/lib/session";
import { logFailure } from "@/lib/log";
import { getOrderForCustomer } from "@/lib/api/customers";
import type { OrderDetail } from "@yiti/shared";
import { OrderDetailView } from "@/components/store/order-detail-view";
import { ClearCart } from "@/components/store/clear-cart";

export const metadata: Metadata = { title: "تفاصيل الطلب" };

// Personalised page: it reads the session cookie and must render per request.
export const instant = false;

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ placed?: string }>;
};

export default async function OrderPage({ params, searchParams }: Props) {
  const customerId = await getSessionCustomerId();
  if (customerId === null) redirect("/account/login");

  const orderId = parseId((await params).id);
  if (orderId === null) notFound();

  // The shopper lands here straight from the checkout, so this is where the cart
  // they just paid for is emptied.
  const justPlaced = (await searchParams).placed === "1";

  return (
    <div className="w-full">
      {justPlaced ? <ClearCart /> : null}
      <LocaleLink href="/account/orders" className="text-sm text-brand-700 underline-offset-4 hover:underline">
        → كل الطلبات
      </LocaleLink>
      <div className="mt-4">
        <Suspense fallback={<Skeleton className="h-64 w-full rounded-[var(--radius-card)]" />}>
          <OrderSection orderId={orderId} />
        </Suspense>
      </div>
    </div>
  );
}

async function OrderSection({ orderId }: { orderId: number }) {
  let order: OrderDetail | null = null;
  try {
    order = await getOrderForCustomer(orderId);
  } catch (error) {
    logFailure("account:order-detail", error);
    return <DataUnavailable section="الطلب" />;
  }

  // An order that belongs to another customer is reported as missing.
  if (!order) notFound();

  return <OrderDetailView order={order} />;
}
