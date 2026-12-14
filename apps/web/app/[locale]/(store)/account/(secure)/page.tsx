import type { Metadata } from "next";
import { LocaleLink } from "@/lib/i18n/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { buttonClasses } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { DataUnavailable } from "@/components/store/data-unavailable";
import { EmptyState } from "@/components/store/empty-state";
import { signOut } from "@/app/[locale]/(store)/account/actions";
import { getSessionCustomerId } from "@/lib/session";
import { logFailure } from "@/lib/log";
import { formatDate } from "@/lib/format";
import { getLocale, getT } from "@/lib/i18n/server";
import { translate } from "@/lib/i18n/dictionaries";
import { OrderTable } from "@/components/store/order-table";
import { getCustomerProfile, listOrdersForCustomer } from "@/lib/api/customers";
import type { CustomerProfile, OrderSummary } from "@yiti/shared";

export async function generateMetadata(): Promise<Metadata> {
  return { title: translate(await getLocale(), "حسابي") };
}

// Personalised page: it reads the session cookie and must render per request.
export const instant = false;

export default async function AccountPage({
  searchParams,
}: {
  searchParams: Promise<{ deletion?: string; error?: string }>;
}) {
  const customerId = await getSessionCustomerId();
  if (customerId === null) redirect("/account/login");
  const { deletion, error } = await searchParams;

  return (
    <div className="w-full">
      {deletion === "requested" ? <DeletionRequested /> : null}
      {error === "1" ? <DeletionFailed /> : null}
      <Suspense fallback={<Skeleton className="h-24 w-full rounded-[var(--radius-card)]" />}>
        <AccountSection />
      </Suspense>
    </div>
  );
}

/** The old module's word after the form is sent: the confirmation link is on its way to the mailbox. */
async function DeletionRequested() {
  const t = await getT();
  return (
    <div className="mb-4 rounded-[var(--radius-card)] border border-brand-200 bg-brand-50 p-4 text-sm text-ink">
      {t("بعتنا رابط تأكيد على بريدك الإلكتروني. افتح الرابط عشان تأكد حذف الحساب.")}
    </div>
  );
}

async function DeletionFailed() {
  const t = await getT();
  return (
    <div className="mb-4 rounded-[var(--radius-card)] border border-danger-100 bg-danger-100 p-4 text-sm text-danger-700">
      {t("مقدرناش نطلب حذف الحساب دلوقتي. جرّب تاني بعد شوية.")}
    </div>
  );
}

type AccountData = { profile: CustomerProfile; orders: OrderSummary[] };

async function AccountSection() {
  const t = await getT();
  const locale = await getLocale();
  let data: AccountData | null = null;
  try {
    const [profile, orders] = await Promise.all([
      getCustomerProfile(),
      listOrdersForCustomer({ limit: 5 }),
    ]);
    if (profile) data = { profile, orders };
  } catch (error) {
    logFailure("account:overview", error);
    return <DataUnavailable section={t("حسابك")} />;
  }

  if (!data) {
    // The cookie points at a customer that no longer exists or is disabled.
    return (
      <EmptyState
        title={t("الحساب مش متاح")}
        description={t("الجلسة مش مربوطة بحساب مفعّل. سجّل الدخول تاني.")}
        action={
          <LocaleLink href="/account/login" className={buttonClasses({ size: "sm", variant: "outline" })}>
            {t("تسجيل الدخول")}
          </LocaleLink>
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
          <p className="text-xs text-muted">{t("عضو معانا من")} {formatDate(profile.dateAdded, locale)}</p>
        </div>
      </header>

      <section className="space-y-4">
        <div className="flex items-end justify-between gap-3">
          <h2 className="text-lg font-semibold text-ink">{t("آخر الطلبات")}</h2>
          <LocaleLink href="/account/orders" className="text-sm text-brand-700 underline-offset-4 hover:underline">
            {t("كل الطلبات")}
          </LocaleLink>
        </div>

        <div className="flex flex-wrap gap-2 pt-1">
          <LocaleLink href="/account/edit" className="text-sm text-brand-700 underline-offset-4 hover:underline">
            {t("تعديل بيانات الحساب")}
          </LocaleLink>
          <span className="text-muted">·</span>
          <LocaleLink href="/account/password" className="text-sm text-brand-700 underline-offset-4 hover:underline">
            {t("تغيير كلمة السر")}
          </LocaleLink>
        </div>

        {orders.length === 0 ? (
          <EmptyState
            title={t("مفيش طلبات لسه")}
            description={t("أول ما تعمل طلب، هيظهر هنا مع حالته.")}
            action={
              <LocaleLink href="/products" className={buttonClasses({ size: "sm", variant: "outline" })}>
                {t("تصفّح المنتجات")}
              </LocaleLink>
            }
          />
        ) : (
          <OrderTable orders={orders} />
        )}
      </section>
    </div>
  );
}
