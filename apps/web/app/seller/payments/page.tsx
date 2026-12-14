import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { sellerPaymentsRequest } from "@/lib/api/vendor";
import { getVendorProfile, vendorToken } from "@/lib/vendor-session";
import { EmptyState, PageHeader, btnSecondary, input, tableHead, tableWrap, td, th, trHover } from "../../admin/ui";

export const metadata: Metadata = { title: "المدفوعات" };
export const instant = false;

type Props = { searchParams: Promise<{ from?: string; to?: string; page?: string }> };

function money(value: number) {
  return `${value.toFixed(3)} ر.ع.`;
}

/** What the store paid this shop, the same list the old panel shows. */
export default async function SellerPaymentsPage({ searchParams }: Props) {
  const profile = await getVendorProfile();
  if (!profile) redirect("/seller/login");
  const token = await vendorToken();
  if (!token) redirect("/seller/login");

  const { from, to, page } = await searchParams;
  const current = Math.max(1, Number(page ?? "1") || 1);

  let data: Awaited<ReturnType<typeof sellerPaymentsRequest>> | null = null;
  let failed = false;
  try {
    data = await sellerPaymentsRequest(token, { from, to, page: current });
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) redirect("/seller/login");
    failed = true;
  }

  const pages = data ? Math.max(1, Math.ceil(data.total / 20)) : 1;
  const rows = data?.items ?? [];
  const href = (next: number) =>
    `/seller/payments?${new URLSearchParams({
      ...(from ? { from } : {}),
      ...(to ? { to } : {}),
      page: String(next),
    }).toString()}`;

  return (
    <div className="space-y-4">
      <PageHeader
        title="المدفوعات"
        meta={data ? `${data.total.toLocaleString("en-OM")} دفعة من ${data.from} إلى ${data.to}` : undefined}
        action={<Link href="/seller" className={btnSecondary}>متجري</Link>}
      />

      <form className="flex flex-wrap items-end gap-2" action="/seller/payments">
        <label className="block">
          <span className="mb-1 block text-xs text-muted">من تاريخ</span>
          <input name="from" type="date" defaultValue={from ?? ""} className={input} dir="ltr" />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs text-muted">إلى تاريخ</span>
          <input name="to" type="date" defaultValue={to ?? ""} className={input} dir="ltr" />
        </label>
        <button type="submit" className={btnSecondary}>تصفية</button>
      </form>

      {failed ? (
        <EmptyState>تعذّر قراءة المدفوعات الآن. جرّب تحديث الصفحة.</EmptyState>
      ) : rows.length === 0 ? (
        <EmptyState>مفيش دفعات مسجلة في الفترة دي.</EmptyState>
      ) : (
        <div className={tableWrap}>
          <table className="w-full text-sm">
            <thead className={tableHead}>
              <tr>
                <th className={th}>معرف المعاملة</th>
                <th className={th}>كمية</th>
                <th className={th}>طريقة الدفع</th>
                <th className={th}>الحالة</th>
                <th className={th}>تاريخ الإنشاء</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className={trHover}>
                  <td className={td} dir="ltr">{row.transactionId || "—"}</td>
                  <td className={td}>{money(row.amount)}</td>
                  <td className={td}>{row.paymentMode || "—"}</td>
                  <td className={td}>{row.status || "—"}</td>
                  <td className={td}>{row.createdAt.slice(0, 10)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {pages > 1 ? (
        <div className="flex items-center justify-between text-sm">
          {current > 1 ? <Link href={href(current - 1)} className={btnSecondary}>السابق</Link> : <span />}
          <span className="text-xs text-muted">صفحة {current} من {pages}</span>
          {current < pages ? <Link href={href(current + 1)} className={btnSecondary}>التالي</Link> : <span />}
        </div>
      ) : null}

      <p className="text-xs text-muted">
        الدفعات بيسجلها فريق يتي، وبتظهر هنا أول ما تتسجل. مفيش طلب سحب من ناحية البائع.
      </p>
    </div>
  );
}
