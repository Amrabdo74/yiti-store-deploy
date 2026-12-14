import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { adminCustomer, adminCustomerGroups, adminState, adminUpdateCustomerDetails } from "@/lib/api/admin";
import {
  ErrorNote,
  Notice,
  btnPrimary,
  fieldLabel,
  input,
  MobileRow,
  PageHeader,
  SectionTitle,
  StatusPill,
  btnSecondary,
  orderTone,
  statusLabel,
  tableHead,
  tableWrap,
  td,
  th,
  trHover,
  when,
} from "../../ui";

export const metadata: Metadata = { title: "عميل" };
export const instant = false;

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ saved?: string; error?: string }>;
};

function money(value: number, currency = "OMR") {
  return `${value.toFixed(3)} ${currency === "OMR" ? "ر.ع." : currency}`;
}

/** One customer: who they are, where they live, and what they have ordered. */
export default async function AdminCustomerPage({ params, searchParams }: Props) {
  const state = await adminState();
  if (!state) redirect("/admin/login");
  if (state.setupRequired) redirect("/admin/setup");
  if (!state.signedIn) redirect("/admin/login");

  const { id } = await params;
  const customerId = Number(id);
  if (!Number.isInteger(customerId) || customerId <= 0) notFound();

  let customer: Awaited<ReturnType<typeof adminCustomer>> | null = null;
  try {
    customer = await adminCustomer(customerId);
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) redirect("/admin/login");
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  }

  const groups = await adminCustomerGroups()
    .then((result) => result.rows)
    .catch(() => [] as { id: number; name: string }[]);
  const { saved: savedRaw, error: failedRaw } = await searchParams;
  const saved = savedRaw === "1";
  const failed = failedRaw;

  async function save(formData: FormData) {
    "use server";
    try {
      await adminUpdateCustomerDetails(customerId, {
        firstname: String(formData.get("firstname") ?? "").trim(),
        lastname: String(formData.get("lastname") ?? "").trim(),
        email: String(formData.get("email") ?? "").trim(),
        telephone: String(formData.get("telephone") ?? "").trim(),
        status: formData.get("status") === "on",
        customerGroupId: Number(formData.get("customerGroupId") ?? 0),
        isSeller: formData.get("isSeller") === "on",
        storeName: String(formData.get("storeName") ?? "").trim(),
        commission: Number(formData.get("commission") ?? 0),
      });
    } catch (error) {
      if (error instanceof ApiError) redirect(`/admin/customers/${customerId}?error=1`);
      throw error;
    }
    redirect(`/admin/customers/${customerId}?saved=1`);
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title={customer.name || `عميل #${customer.id}`}
        meta={
          <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="text-muted" dir="ltr">#{customer.id}</span>
            <StatusPill tone={customer.status ? "ok" : "neutral"}>
              {customer.status ? "مفعّل" : "موقوف"}
            </StatusPill>
            <span dir="ltr">{when(customer.dateAdded)}</span>
          </span>
        }
        action={
          <Link href="/admin/customers" className={btnSecondary}>
            كل العملاء
          </Link>
        }
      />

      {saved ? <Notice>تم الحفظ.</Notice> : null}
      {failed ? <ErrorNote>تعذّر الحفظ. راجع البيانات.</ErrorNote> : null}

      <section className="rounded-[var(--radius-card)] border border-line bg-surface p-4">
        <h2 className="mb-3 text-sm font-semibold text-ink">بيانات العميل</h2>
        <form action={save} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <label className="space-y-1">
            <span className={fieldLabel}>الاسم الأول</span>
            <input name="firstname" required maxLength={32} defaultValue={customer.firstname} className={input} />
          </label>
          <label className="space-y-1">
            <span className={fieldLabel}>اسم العائلة</span>
            <input name="lastname" required maxLength={32} defaultValue={customer.lastname} className={input} />
          </label>
          <label className="space-y-1">
            <span className={fieldLabel}>البريد الالكتروني</span>
            <input name="email" type="email" required defaultValue={customer.email} className={input} dir="ltr" />
          </label>
          <label className="space-y-1">
            <span className={fieldLabel}>رقم الهاتف أو الجوال</span>
            <input name="telephone" defaultValue={customer.telephone} maxLength={32} className={input} dir="ltr" />
          </label>
          <label className="space-y-1">
            <span className={fieldLabel}>مجموعة العميل</span>
            <select name="customerGroupId" defaultValue={customer.customerGroupId} className={input}>
              {groups.map((group) => (
                <option key={group.id} value={group.id}>
                  {group.name}
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-end gap-2 pb-2 text-sm text-ink-soft">
            <input type="checkbox" name="status" defaultChecked={customer.status} className="size-4" />
            الحالة
          </label>

          <label className="flex items-end gap-2 pb-2 text-sm text-ink-soft sm:col-span-2 lg:col-span-3">
            <input type="checkbox" name="isSeller" defaultChecked={customer.isSeller} className="size-4" />
            كن بائعًا
          </label>
          <label className="space-y-1">
            <span className={fieldLabel}>اسم المتجر</span>
            <input name="storeName" defaultValue={customer.storeName} maxLength={255} className={input} />
          </label>
          <label className="space-y-1">
            <span className={fieldLabel}>العمولة (%)</span>
            <input
              name="commission"
              type="number"
              step="0.01"
              min={0}
              max={100}
              defaultValue={customer.commission}
              className={input}
              dir="ltr"
            />
          </label>
          <div className="flex items-end">
            <button type="submit" className={btnPrimary}>
              حفظ
            </button>
          </div>
        </form>
      </section>

      <div className="grid gap-3 lg:grid-cols-[1fr_320px]">
        <section className="min-w-0 space-y-3">
          <div className="rounded-[var(--radius-card)] border border-line bg-surface p-3.5">
            <SectionTitle>بيانات التواصل</SectionTitle>
            <dl className="mt-2 grid gap-2 text-sm sm:grid-cols-2">
              <div className="min-w-0">
                <dt className="text-xs text-muted">الهاتف</dt>
                <dd className="text-ink" dir="ltr">
                  {customer.telephone || "—"}
                </dd>
              </div>
              <div className="min-w-0">
                <dt className="text-xs text-muted">البريد</dt>
                <dd className="truncate text-ink" dir="ltr">
                  {customer.email || "—"}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted">النشرة البريدية</dt>
                <dd className="text-ink">{customer.newsletter ? "مشترك" : "غير مشترك"}</dd>
              </div>
            </dl>
          </div>

          <div className="rounded-[var(--radius-card)] border border-line bg-surface p-3.5">
            <SectionTitle>العناوين</SectionTitle>
            {customer.addresses.length === 0 ? (
              <p className="mt-2 text-sm text-muted">مفيش عناوين محفوظة.</p>
            ) : (
              <ul className="mt-2 grid gap-2 sm:grid-cols-2">
                {customer.addresses.map((address) => (
                  <li
                    key={address.id}
                    className="rounded-[var(--radius-control)] border border-line bg-canvas px-3 py-2 text-sm"
                  >
                    <p className="font-medium text-ink" dir="auto">
                      {address.name || "بدون اسم"}
                    </p>
                    {address.company ? (
                      <p className="text-xs text-muted" dir="auto">
                        {address.company}
                      </p>
                    ) : null}
                    <p className="mt-1 leading-6 text-ink-soft" dir="auto">
                      {[address.line1, address.line2].filter(Boolean).join("، ") || "—"}
                    </p>
                    <p className="text-xs text-muted" dir="auto">
                      {[address.city, address.zone, address.country].filter(Boolean).join(" · ")}
                      {address.postcode ? ` · ${address.postcode}` : ""}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="space-y-2">
            <SectionTitle>آخر الطلبات</SectionTitle>
            {customer.recentOrders.length === 0 ? (
              <p className="rounded-[var(--radius-card)] border border-dashed border-line-strong bg-surface px-4 py-6 text-center text-sm text-muted">
                العميل ده لسه ما عملش طلبات.
              </p>
            ) : (
              <>
              <ul className="grid gap-2 md:hidden">
                {customer.recentOrders.map((order) => (
                  <MobileRow
                    key={order.id}
                    href={`/admin/orders/${order.id}`}
                    title={<span>طلب <span dir="ltr">#{order.id}</span></span>}
                    right={money(order.total, order.currencyCode)}
                    fields={[
                      { label: "التاريخ", value: <span dir="ltr">{when(order.dateAdded)}</span> },
                      {
                        label: "الحالة",
                        value: (
                          <StatusPill tone={orderTone(order.statusId, order.statusName)}>
                            {statusLabel(order.statusId, order.statusName)}
                          </StatusPill>
                        ),
                      },
                    ]}
                  />
                ))}
              </ul>

              <div className={`hidden md:block ${tableWrap}`}>
                <table className="w-full text-sm">
                  <thead className={tableHead}>
                    <tr>
                      <th className={th}>الطلب</th>
                      <th className={th}>التاريخ</th>
                      <th className={`${th} text-start`}>الإجمالي</th>
                      <th className={th}>الحالة</th>
                    </tr>
                  </thead>
                  <tbody>
                    {customer.recentOrders.map((order) => (
                      <tr key={order.id} className={`border-b border-line last:border-b-0 ${trHover}`}>
                        <td className={td}>
                          <Link
                            href={`/admin/orders/${order.id}`}
                            className="text-brand-700 hover:underline"
                          >
                            <span dir="ltr">#{order.id}</span>
                          </Link>
                        </td>
                        <td className={`${td} whitespace-nowrap text-xs text-ink-soft`} dir="ltr">
                          {when(order.dateAdded)}
                        </td>
                        <td className={`${td} whitespace-nowrap`}>
                          {money(order.total, order.currencyCode)}
                        </td>
                        <td className={td}>
                          <StatusPill tone={orderTone(order.statusId, order.statusName)}>
                            {statusLabel(order.statusId, order.statusName)}
                          </StatusPill>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              </>
            )}
          </div>
        </section>

        <aside className="min-w-0 space-y-3">
          <div className="rounded-[var(--radius-card)] border border-line bg-surface p-3.5">
            <SectionTitle>ملخص</SectionTitle>
            <dl className="mt-2 space-y-2 text-sm">
              <div className="flex items-baseline justify-between gap-2">
                <dt className="text-muted">عدد الطلبات</dt>
                <dd className="font-medium text-ink">{customer.orders}</dd>
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <dt className="text-muted">إجمالي المشتريات</dt>
                <dd className="font-medium text-ink">{money(customer.spent)}</dd>
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <dt className="text-muted">سُجّل في</dt>
                <dd className="text-ink-soft" dir="ltr">
                  {when(customer.dateAdded)}
                </dd>
              </div>
            </dl>
          </div>
        </aside>
      </div>
    </div>
  );
}
