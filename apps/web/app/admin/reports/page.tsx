import type { Metadata } from "next";
import { redirect } from "next/navigation";
import {
  adminActivityReport,
  adminCouponReport,
  adminCustomersReport,
  adminMarketingReport,
  adminRewardReport,
  adminSearchReport,
  adminTransactionReport,
  adminProductsReport,
  adminReturnsReport,
  adminSalesReport,
  adminState,
  adminTotalsReport,
} from "@/lib/api/admin";
import { ErrorNote, Notice, PageHeader, tableHead, tableWrap, td, th, trHover, input, btnPrimary, when } from "../ui";

export const metadata: Metadata = { title: "التقارير" };
export const instant = false;

type Props = { searchParams: Promise<{ from?: string; to?: string; unconfirmed?: string; type?: string }> };

/**
 * The report types the old admin's التقارير screen offers, named from its own
 * language files, in the order its report list gives them.
 */
const REPORT_TYPES: { code: string; name: string }[] = [
  { code: "sale_order", name: "تقرير المبيعات" },
  { code: "sale_return", name: "تقرير إرجاع المنتجات" },
  { code: "sale_shipping", name: "تقرير شحن المنتجات" },
  { code: "sale_tax", name: "تقرير الضريبة" },
  { code: "sale_coupon", name: "تقرير قسائم التخفيض" },
  { code: "customer_order", name: "تقرير طلبات العملاء" },
  { code: "customer_reward", name: "تقرير نقاط المكافآت للعملاء" },
  { code: "customer_transaction", name: "تقرير رصيد العميل" },
  { code: "customer_activity", name: "تقرير آخر أحداث العملاء" },
  { code: "customer_search", name: "تقرير بحث العملاء" },
  { code: "product_purchased", name: "تقرير المنتجات التي تم شراؤها" },
  { code: "product_viewed", name: "تقرير المنتجات التي تمت مشاهدتها" },
  { code: "marketing", name: "تقرير التسويق" },
  { code: "abandoned_carts", name: "سلة المشتريات المتروكة" },
];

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
  // اختر نوع التقرير: the old screen picks one report and shows it alone; nothing
  // chosen shows the three this store already counts.
  const type = query.type ?? "";
  const shows = (...codes: string[]) => type === "" || codes.includes(type);
  const chosen = REPORT_TYPES.find((row) => row.code === type);

  const iso = (date: Date) => date.toISOString().slice(0, 10);

  const totalsKind = type === "sale_shipping" ? "shipping" : type === "sale_tax" ? "tax" : null;
  let totals: Awaited<ReturnType<typeof adminTotalsReport>> | null = null;
  let returns: Awaited<ReturnType<typeof adminReturnsReport>> | null = null;
  let coupons: Awaited<ReturnType<typeof adminCouponReport>> | null = null;
  let searches: Awaited<ReturnType<typeof adminSearchReport>> | null = null;
  let campaigns: Awaited<ReturnType<typeof adminMarketingReport>> | null = null;
  let rewards: Awaited<ReturnType<typeof adminRewardReport>> | null = null;
  let transactions: Awaited<ReturnType<typeof adminTransactionReport>> | null = null;
  let activity: Awaited<ReturnType<typeof adminActivityReport>> | null = null;
  let sales: Awaited<ReturnType<typeof adminSalesReport>> | null = null;
  let products: Awaited<ReturnType<typeof adminProductsReport>> | null = null;
  let customers: Awaited<ReturnType<typeof adminCustomersReport>> | null = null;
  let failed = false;
  try {
    if (totalsKind) totals = await adminTotalsReport(totalsKind, { from: from.toISOString(), to: toEnd.toISOString(), unconfirmed: includeUnconfirmed });
    if (type === "sale_return") returns = await adminReturnsReport({ from: from.toISOString(), to: toEnd.toISOString() });
    if (type === "sale_coupon") coupons = await adminCouponReport({ from: from.toISOString(), to: toEnd.toISOString() });
    if (type === "customer_search") searches = await adminSearchReport({ from: from.toISOString(), to: toEnd.toISOString() });
    if (type === "marketing") campaigns = await adminMarketingReport({ from: from.toISOString(), to: toEnd.toISOString() });
    if (type === "customer_reward") rewards = await adminRewardReport({ from: from.toISOString(), to: toEnd.toISOString() });
    if (type === "customer_transaction") transactions = await adminTransactionReport({ from: from.toISOString(), to: toEnd.toISOString() });
    if (type === "customer_activity") activity = await adminActivityReport({ from: from.toISOString(), to: toEnd.toISOString() });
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

      <form className="flex flex-wrap items-end gap-3 rounded-[var(--radius-card)] border border-line bg-white p-3" method="get">
        <label className="block">
          <span className="mb-1.5 block text-xs font-medium text-ink-soft">اختر نوع التقرير</span>
          <select name="type" defaultValue={type} className={input}>
            <option value="">الكل</option>
            {REPORT_TYPES.map((row) => (
              <option key={row.code} value={row.code}>{row.name}</option>
            ))}
          </select>
        </label>
        <input type="hidden" name="from" value={iso(from)} />
        <input type="hidden" name="to" value={iso(to)} />
        {includeUnconfirmed ? <input type="hidden" name="unconfirmed" value="1" /> : null}
        <button type="submit" className={btnPrimary}>تصفية</button>
      </form>

      {chosen && !["sale_order", "sale_tax", "sale_shipping", "sale_return", "sale_coupon", "customer_search", "marketing", "customer_reward", "customer_transaction", "customer_activity", "customer_order", "product_purchased", "product_viewed", "abandoned_carts"].includes(chosen.code) ? (
        <Notice>
          {chosen.name} لسه مش مبني في المتجر الجديد. الشاشة القديمة كانت بتفتحه من نفس القائمة، وهو في قايمة
          الشغل.
        </Notice>
      ) : null}

      <form className="flex flex-wrap items-end gap-3" method="get">
        <input type="hidden" name="type" value={type} />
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

      {type === "abandoned_carts" ? (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold text-ink">سلة المشتريات المتروكة</h2>
          <p className="text-sm text-ink-soft">
            السلات المتروكة ليها شاشتها:{" "}
            <a className="text-brand-700 hover:underline" href="/admin/cart-history">السلات المتروكة</a>.
          </p>
        </section>
      ) : null}

      {rewards ? (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold text-ink">تقرير نقاط المكافآت للعملاء</h2>
          <div className={tableWrap}>
            <table className="w-full text-sm">
              <thead className={tableHead}>
                <tr>
                  <th className={th}>اسم العميل</th>
                  <th className={th}>البريد الالكتروني</th>
                  <th className={th}>نقاط المكافآت</th>
                  <th className={th}>رقم الطلب</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rewards.rows.length === 0 ? (
                  <tr><td className={td} colSpan={4}>مفيش نقاط مكافآت في الفترة دي.</td></tr>
                ) : (
                  rewards.rows.map((row) => (
                    <tr key={row.email} className={trHover}>
                      <td className={td} data-label="اسم العميل">{row.customer}</td>
                      <td className={`${td} text-xs text-ink-soft`} dir="ltr">{row.email}</td>
                      <td className={`${td} tabular-nums`} dir="ltr">{row.points}</td>
                      <td className={`${td} tabular-nums`} dir="ltr">{row.orders}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-muted">{rewards.total} نقطة في الفترة.</p>
        </section>
      ) : null}

      {transactions ? (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold text-ink">تقرير رصيد العميل</h2>
          <div className={tableWrap}>
            <table className="w-full text-sm">
              <thead className={tableHead}>
                <tr>
                  <th className={th}>اسم العميل</th>
                  <th className={th}>البريد الالكتروني</th>
                  <th className={th}>الوصف</th>
                  <th className={th}>الاجمالي</th>
                  <th className={th}>تاريخ الإضافة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {transactions.rows.length === 0 ? (
                  <tr><td className={td} colSpan={5}>مفيش حركة رصيد في الفترة دي.</td></tr>
                ) : (
                  transactions.rows.map((row, index) => (
                    <tr key={`${row.email}-${index}`} className={trHover}>
                      <td className={td} data-label="اسم العميل">{row.customer}</td>
                      <td className={`${td} text-xs text-ink-soft`} dir="ltr">{row.email}</td>
                      <td className={`${td} text-xs text-ink-soft`}>{row.description}</td>
                      <td className={`${td} tabular-nums`} dir="ltr">{money(row.amount)}</td>
                      <td className={`${td} text-xs text-ink-soft`} dir="ltr">{when(row.dateAdded)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-muted">{transactions.total} حركة في الفترة.</p>
        </section>
      ) : null}

      {activity ? (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold text-ink">تقرير آخر أحداث العملاء</h2>
          <div className={tableWrap}>
            <table className="w-full text-sm">
              <thead className={tableHead}>
                <tr>
                  <th className={th}>العميل</th>
                  <th className={th}>ملاحظات</th>
                  <th className={th}>آي بي</th>
                  <th className={th}>تاريخ التسجيل</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {activity.rows.length === 0 ? (
                  <tr><td className={td} colSpan={4}>مفيش أحداث في الفترة دي.</td></tr>
                ) : (
                  activity.rows.map((row, index) => (
                    <tr key={`${row.ip}-${index}`} className={trHover}>
                      <td className={td} data-label="العميل">{row.customer}</td>
                      <td className={`${td} text-xs text-ink-soft`} dir="ltr">{row.comment}</td>
                      <td className={`${td} text-xs text-ink-soft`} dir="ltr">{row.ip}</td>
                      <td className={`${td} text-xs text-ink-soft`} dir="ltr">{when(row.dateAdded)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-muted">{activity.total} حدث في الفترة.</p>
        </section>
      ) : null}

      {coupons ? (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold text-ink">تقرير قسائم التخفيض</h2>
          <div className={tableWrap}>
            <table className="w-full text-sm">
              <thead className={tableHead}>
                <tr>
                  <th className={th}>اسم التخفيض</th>
                  <th className={th}>الرمز</th>
                  <th className={th}>الطلبات</th>
                  <th className={th}>الاجمالي</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {coupons.rows.length === 0 ? (
                  <tr><td className={td} colSpan={4}>مفيش قسائم مستخدمة في الفترة دي.</td></tr>
                ) : (
                  coupons.rows.map((row) => (
                    <tr key={`${row.name}-${row.code}`} className={trHover}>
                      <td className={td} data-label="اسم التخفيض">{row.name}</td>
                      <td className={`${td} font-mono text-xs`} dir="ltr">{row.code}</td>
                      <td className={`${td} tabular-nums`} dir="ltr">{row.orders}</td>
                      <td className={`${td} tabular-nums`} dir="ltr">{money(row.total)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-muted">إجمالي ما خصمته القسائم: {money(coupons.total)}.</p>
        </section>
      ) : null}

      {searches ? (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold text-ink">تقرير بحث العملاء</h2>
          <div className={tableWrap}>
            <table className="w-full text-sm">
              <thead className={tableHead}>
                <tr>
                  <th className={th}>الكلمة</th>
                  <th className={th}>عدد النتائج</th>
                  <th className={th}>عدد الزيارات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {searches.rows.length === 0 ? (
                  <tr><td className={td} colSpan={3}>مفيش عمليات بحث في الفترة دي.</td></tr>
                ) : (
                  searches.rows.map((row) => (
                    <tr key={row.keyword} className={trHover}>
                      <td className={td} data-label="الكلمة">{row.keyword}</td>
                      <td className={`${td} tabular-nums`} dir="ltr">{row.products}</td>
                      <td className={`${td} tabular-nums`} dir="ltr">{row.visits}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-muted">{searches.total} عملية بحث في الفترة.</p>
        </section>
      ) : null}

      {campaigns ? (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold text-ink">تقرير التسويق</h2>
          <div className={tableWrap}>
            <table className="w-full text-sm">
              <thead className={tableHead}>
                <tr>
                  <th className={th}>اسم الحملة</th>
                  <th className={th}>الرمز</th>
                  <th className={th}>النقرات</th>
                  <th className={th}>الطلبات</th>
                  <th className={th}>الاجمالي</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {campaigns.rows.length === 0 ? (
                  <tr><td className={td} colSpan={5}>مفيش حملات مسجلة.</td></tr>
                ) : (
                  campaigns.rows.map((row) => (
                    <tr key={row.name} className={trHover}>
                      <td className={td} data-label="اسم الحملة">{row.name}</td>
                      <td className={`${td} font-mono text-xs`} dir="ltr">{row.code}</td>
                      <td className={`${td} tabular-nums`} dir="ltr">{row.clicks}</td>
                      <td className={`${td} tabular-nums`} dir="ltr">{row.orders}</td>
                      <td className={`${td} tabular-nums`} dir="ltr">{money(row.total)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-muted">{campaigns.total} طلب من الحملات في الفترة.</p>
        </section>
      ) : null}

      {totals ? (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold text-ink">
            {totals.kind === "tax" ? "تقرير الضريبة" : "تقرير الشحن"}
          </h2>
          <div className={tableWrap}>
            <table className="w-full text-sm">
              <thead className={tableHead}>
                <tr>
                  <th className={th}>تاريخ البداية</th>
                  <th className={th}>تاريخ النهاية</th>
                  <th className={th}>{totals.kind === "tax" ? "عنوان الضريبة" : "عنوان الشحن"}</th>
                  <th className={th}>رقم الطلب</th>
                  <th className={th}>الاجمالي</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {totals.rows.length === 0 ? (
                  <tr>
                    <td className={td} colSpan={5}>مفيش حركة في الفترة دي.</td>
                  </tr>
                ) : (
                  totals.rows.map((row) => (
                    <tr key={row.title} className={trHover}>
                      <td className={`${td} text-xs text-ink-soft`} dir="ltr">{iso(from)}</td>
                      <td className={`${td} text-xs text-ink-soft`} dir="ltr">{iso(to)}</td>
                      <td className={td} data-label={totals.kind === "tax" ? "عنوان الضريبة" : "عنوان الشحن"}>{row.title}</td>
                      <td className={`${td} tabular-nums`} dir="ltr">{row.orders}</td>
                      <td className={`${td} tabular-nums`} dir="ltr">{money(row.total)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-muted">
            الإجمالي {money(totals.total)} على {totals.orders} طلب في الفترة.
          </p>
        </section>
      ) : null}

      {returns ? (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold text-ink">تقرير إرجاع المنتجات</h2>
          <div className={tableWrap}>
            <table className="w-full text-sm">
              <thead className={tableHead}>
                <tr>
                  <th className={th}>تاريخ البداية</th>
                  <th className={th}>تاريخ النهاية</th>
                  <th className={th}>رقم الإرجاع</th>
                  <th className={th}>الكمية</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {returns.rows.length === 0 ? (
                  <tr>
                    <td className={td} colSpan={4}>مفيش إرجاعات في الفترة دي.</td>
                  </tr>
                ) : (
                  returns.rows.map((row) => (
                    <tr key={row.returnId} className={trHover}>
                      <td className={`${td} text-xs text-ink-soft`} dir="ltr">{iso(from)}</td>
                      <td className={`${td} text-xs text-ink-soft`} dir="ltr">{iso(to)}</td>
                      <td className={td} dir="ltr">
                        <a className="text-brand-700 hover:underline" href={`/admin/returns`}>{row.returnId}</a>
                      </td>
                      <td className={`${td} tabular-nums`} dir="ltr">{row.quantity}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-muted">{returns.total} إرجاع في الفترة.</p>
        </section>
      ) : null}

      {sales && shows("sale_order") ? (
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

      {products && shows("product_purchased", "product_viewed") ? (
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

      {customers && shows("customer_order") ? (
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
