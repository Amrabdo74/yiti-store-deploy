import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { buttonClasses } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { DataUnavailable } from "@/components/store/data-unavailable";
import { EmptyState } from "@/components/store/empty-state";
import { signOut } from "./actions";
import { getSessionCustomerId } from "@/lib/auth/session";
import { logFailure } from "@/lib/log";
import { formatDate } from "@/lib/format";
import { OrderTable } from "@/components/store/order-table";
import { getDefaultLanguage } from "@/lib/queries/languages";
import { getCustomerProfile, listOrdersForCustomer } from "@/lib/queries/customers";
import type { CustomerProfile, OrderSummary } from "@/lib/queries/customers";

export const metadata: Metadata = { title: "حسابي" };

// Personalised page: it reads the session cookie and must render per request.
export const instant = false;

export default async function AccountPage() {
  const customerId = await getSessionCustomerId();
  if (customerId === null) redirect("/account/login");

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-8 sm:py-10">
      <Suspense fallback={<Skeleton className="h-24 w-full rounded-[var(--radius-card)]" />}>
        <AccountSection customerId={customerId} />
      </Suspense>
    </div>
  );
}

type AccountData = { profile: CustomerProfile; orders: OrderSummary[] };

async function AccountSection({ customerId }: { customerId: number }) {
  let data: AccountData | null = null;
  try {
    const language = await getDefaultLanguage();
    const [profile, orders] = await Promise.all([
      getCustomerProfile(customerId),
      listOrdersForCustomer(customerId, { languageId: language?.id ?? 1, limit: 5 }),
    ]);
    if (profile) data = { profile, orders };
  } catch (error) {
    logFailure("account:overview", error);
    return <DataUnavailable section="حسابك" />;
  }

  if (!data) {
    // The cookie points at a customer that no longer exists or is disabled.
    return (
      <EmptyState
        title="الحساب مش متاح"
        description="الجلسة مش مربوطة بحساب مفعّل. سجّل الدخول تاني."
        action={
          <Link href="/account/login" className={buttonClasses({ size: "sm", variant: "outline" })}>
            تسجيل الدخول
          </Link>
        }
      />
    );
  }

  const { profile, orders } = data;

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-5">
        <div>
          <h1 className="text-2xl font-semibold text-ink">
            {profile.firstname} {profile.lastname}
          </h1>
          <p className="mt-1 text-sm text-muted">{profile.email}</p>
          <p className="text-xs text-muted">عضو معانا من {formatDate(profile.dateAdded)}</p>
        </div>
        <form action={signOut}>
          <button
            type="submit"
            className="rounded-[var(--radius-control)] border border-line-strong bg-surface px-4 py-2 text-sm text-ink-soft transition-colors hover:border-ink-soft hover:text-ink"
          >
            خروج
          </button>
        </form>
      </header>

      <section className="space-y-4">
        <div className="flex items-end justify-between gap-3">
          <h2 className="text-lg font-semibold text-ink">آخر الطلبات</h2>
          <Link href="/account/orders" className="text-sm text-brand-700 underline-offset-4 hover:underline">
            كل الطلبات
          </Link>
        </div>

        {orders.length === 0 ? (
          <EmptyState
            title="مفيش طلبات لسه"
            description="أول ما تعمل طلب، هيظهر هنا مع حالته."
            action={
              <Link href="/products" className={buttonClasses({ size: "sm", variant: "outline" })}>
                تصفّح المنتجات
              </Link>
            }
          />
        ) : (
          <OrderTable orders={orders} />
        )}
      </section>
    </div>
  );
}
