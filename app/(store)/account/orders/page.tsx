import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { DataUnavailable } from "@/components/store/data-unavailable";
import { EmptyState } from "@/components/store/empty-state";
import { buttonClasses } from "@/components/ui/button";
import { OrderTable } from "@/components/store/order-table";
import { getSessionCustomerId } from "@/lib/auth/session";
import { logFailure } from "@/lib/log";
import { getDefaultLanguage } from "@/lib/queries/languages";
import { listOrdersForCustomer } from "@/lib/queries/customers";
import type { OrderSummary } from "@/lib/queries/customers";

export const metadata: Metadata = { title: "طلباتي" };

// Personalised page: it reads the session cookie and must render per request.
export const instant = false;

export default async function OrdersPage() {
  const customerId = await getSessionCustomerId();
  if (customerId === null) redirect("/account/login");

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-8 sm:py-10">
      <h1 className="text-2xl font-semibold text-ink">طلباتي</h1>
      <p className="mt-1 text-sm text-muted">كل الطلبات المسجّلة على حسابك.</p>

      <div className="mt-6">
        <Suspense fallback={<Skeleton className="h-40 w-full rounded-[var(--radius-card)]" />}>
          <OrdersSection customerId={customerId} />
        </Suspense>
      </div>
    </div>
  );
}

async function OrdersSection({ customerId }: { customerId: number }) {
  let orders: OrderSummary[] | null = null;
  try {
    const language = await getDefaultLanguage();
    orders = await listOrdersForCustomer(customerId, { languageId: language?.id ?? 1, limit: 50 });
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
          <Link href="/products" className={buttonClasses({ size: "sm", variant: "outline" })}>
            تصفّح المنتجات
          </Link>
        }
      />
    );
  }

  return <OrderTable orders={orders} />;
}
