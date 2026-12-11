import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { DataUnavailable } from "@/components/store/data-unavailable";
import { parseId } from "@/lib/catalog-load";
import { getSessionCustomerId } from "@/lib/auth/session";
import { logFailure } from "@/lib/log";
import { getDefaultLanguage } from "@/lib/queries/languages";
import { getOrderForCustomer } from "@/lib/queries/customers";
import type { OrderDetail } from "@/lib/queries/customers";
import { OrderDetailView } from "@/components/store/order-detail-view";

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

  return <OrderDetailView order={order} />;
}
