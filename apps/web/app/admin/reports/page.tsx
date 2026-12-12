import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { adminCustomersReport, adminProductsReport, adminSalesReport, adminState } from "@/lib/api/admin";
import { ErrorNote, PageHeader, tableWrap, td, th, trHover, input, btnPrimary } from "../ui";

export const metadata: Metadata = { title: "التقارير" };
export const instant = false;

type Props = { searchParams: Promise<{ from?: string; to?: string; unconfirmed?: string }> };

function money(value: number) {
  return `${value.toFixed(3)} ر.ع.`;
}

/** A date input's value as a day, with the range covering both ends. */
function day(value: string | undefined, fallback: Date): Date {
  if (!value) return fallback;
  const parsed = new Date(`${value}T00:00:00`);
  return Number.isNaN(parsed.getTime()) ? fallback : parsed;
}

/**
 * The three reports the old admin reads most: what sold over a period, what
 * people look at and buy, and who the best customers are. Every figure is
 * counted from the orders themselves, and nothing here writes.
 */
export default async function AdminReportsPage({ searchParams }: Props) {
  const state = await adminState();
  if (!state) redirect("/admin/login");
  if (state.setupRequired) redirect("/admin/setup");
  if (!state.signedIn) redirect("/admin/login");

  const query = await searchParams;
  const today = new Date();
  const from = day(query.from, new Date(today.getTime() - 29 * 24 * 60 * 60 * 1000));
  const to = day(query.to, today);
  // The end of the chosen day, so the day itself is included.
  const toEnd = new Date(to.getTime() + 24 * 60 * 60 * 1000 - 1);
  // The old store left 61% of its orders with no status at all; counting them is
  // the reader's choice, not a decision baked into the report.
  const includeUnconfirmed = query.unconfirmed === "1";

  const iso = (date: Date) => date.toISOString().slice(0, 10);

  let sales: Awaited<ReturnType<typeof adminSalesReport>> | null = null;
  let products: Awaited<ReturnType<typeof adminProductsReport>> | null = null;
  let customers: Awaited<ReturnType<typeof adminCustomersReport>> | null = null;
  let failed = false;
  try {
    [sales, products, customers] = await Promise.all([
      adminSalesReport({ from: from.toISOString(), to: toEnd.toISOString() }, includeUnconfirmed),
      adminProductsReport(),
      adminCustomersReport(includeUnconfirmed),
    ]);
  } catch {
    failed = true;
  }

  return (
    <div className="space-y-8">
      <PageHeader title="التقارير" meta="المبيعات وأفضل المنتجات وأفضل العملاء، محسوبة من الطلبات نفسها." />

      <form className="flex flex-wrap items-end gap-3" method="get">
        <label className="block">
          <span className="mb-1.5 block text-xs font-medium text-ink-soft">من</span>
          <input type="date" name="from" defaultValue={iso(from)} className={input} />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-xs font-medium text-ink-soft">إلى</span>
          <input type="date" name="to" defaultValue={iso(to)} className={input} />
        </label>
        <label className="flex items-center gap-2 pb-2 text-sm text-ink-soft">
          <input
            type="checkbox"
            name="unconfirmed"
            value="1"
            defaultChecked={includeUnconfirmed}
            className="size-4"
          />
          احسب الطلبات اللي من غير حالة
        </label>
        <button type="submit" className={btnPrimary}>
          اعرض
        </button>
      </form>

      {failed ? <ErrorNote>تعذّر تحميل التقارير الآن.</ErrorNote> : null}

      {sales ? (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold text-ink">المبيعات</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-[var(--radius-card)] border border-line bg-surface p-4">
              <p className="text-xs text-muted">عدد الطلبات</p>
              <p className="mt-1 text-2xl font-semibold text-ink">{sales.orderCount}</p>
            </div>
            <div className="rounded-[var(--radius-card)] border border-line bg-surface p-4">
              <p className="text-xs text-muted">الإجمالي</p>
              <p className="mt-1 text-2xl font-semibold text-ink">{money(sales.total)}</p>
            </div>
          </div>

          <div className={tableWrap}>
            <table className="w-full text-sm">
              <thead className="border-b border-line bg-canvas text-xs text-ink-soft">
                <tr>
                  <th className={th}>المنتج</th>
                  <th className={th}>الكمية</th>
                  <th className={th}>الإجمالي</th>
                </tr>
              </thead>
              <tbody>
                {sales.topProducts.length === 0 ? (
                  <tr>
                    <td className={td} colSpan={3}>
                      مفيش مبيعات في الفترة دي.
                    </td>
                  </tr>
                ) : (
                  sales.topProducts.map((row) => (
                    <tr key={`${row.productId}-${row.name}`} className={trHover}>
                      <td className={td} data-label="المنتج">{row.name}</td>
                      <td className={td} data-label="الكمية">{row.quantity}</td>
                      <td className={td} data-label="الإجمالي">{money(row.total)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      {products ? (
        <section className="grid gap-6 lg:grid-cols-2">
          <div className="space-y-3">
            <h2 className="text-lg font-semibold text-ink">الأكثر مشاهدة</h2>
            <div className={tableWrap}>
              <table className="w-full text-sm">
                <thead className="border-b border-line bg-canvas text-xs text-ink-soft">
                  <tr>
                    <th className={th}>المنتج</th>
                    <th className={th}>المشاهدات</th>
                  </tr>
                </thead>
                <tbody>
                  {products.topViewed.map((row) => (
                    <tr key={row.productId} className={trHover}>
                      <td className={td} data-label="المنتج">{row.name}</td>
                      <td className={td} data-label="المشاهدات">{row.viewed}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="space-y-3">
            <h2 className="text-lg font-semibold text-ink">الأكثر بيعاً</h2>
            <div className={tableWrap}>
              <table className="w-full text-sm">
                <thead className="border-b border-line bg-canvas text-xs text-ink-soft">
                  <tr>
                    <th className={th}>المنتج</th>
                    <th className={th}>الكمية</th>
                    <th className={th}>الإجمالي</th>
                  </tr>
                </thead>
                <tbody>
                  {products.topSold.map((row) => (
                    <tr key={`${row.productId}-${row.name}`} className={trHover}>
                      <td className={td} data-label="المنتج">{row.name}</td>
                      <td className={td} data-label="الكمية">{row.quantity}</td>
                      <td className={td} data-label="الإجمالي">{money(row.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      ) : null}

      {customers ? (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold text-ink">أفضل العملاء</h2>
          <div className={tableWrap}>
            <table className="w-full text-sm">
              <thead className="border-b border-line bg-canvas text-xs text-ink-soft">
                <tr>
                  <th className={th}>العميل</th>
                  <th className={th}>البريد</th>
                  <th className={th}>الطلبات</th>
                  <th className={th}>الإجمالي</th>
                </tr>
              </thead>
              <tbody>
                {customers.rows.length === 0 ? (
                  <tr>
                    <td className={td} colSpan={4}>
                      مفيش عملاء بطلبات لحد الآن.
                    </td>
                  </tr>
                ) : (
                  customers.rows.map((row) => (
                    <tr key={row.customerId} className={trHover}>
                      <td className={td} data-label="العميل">{row.name}</td>
                      <td className={td} data-label="البريد">{row.email}</td>
                      <td className={td} data-label="الطلبات">{row.orderCount}</td>
                      <td className={td} data-label="الإجمالي">{money(row.total)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}
    </div>
  );
}
