import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { OrderDetail } from "@yiti/shared";
import { DataUnavailable } from "@/components/store/data-unavailable";
import { OrderDetailView } from "@/components/store/order-detail-view";
import { ApiError } from "@/lib/api/client";
import { orderByTokenRequest } from "@/lib/api/orders";
import { logFailure } from "@/lib/log";

export const metadata: Metadata = { title: "تفاصيل الطلب", robots: { index: false, follow: false } };

// The token is the credential, so the page renders per request and is never cached.
export const instant = false;

type Props = { params: Promise<{ token: string }> };

/**
 * A guest's own order.
 *
 * The link carries the signed token issued when the order was placed, so a
 * shopper who never made an account still gets back to their order — and nobody
 * who guesses an order number does.
 */
export default async function GuestOrderPage({ params }: Props) {
  const { token } = await params;

  let order: OrderDetail | null = null;
  try {
    order = await orderByTokenRequest<OrderDetail>(token);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    logFailure("order:by-token", error);
    return (
      <div className="mx-auto w-full max-w-4xl px-4 py-8 sm:py-10">
        <DataUnavailable section="الطلب" />
      </div>
    );
  }

  if (!order) notFound();

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-8 sm:py-10">
      <OrderDetailView order={order} />
    </div>
  );
}
