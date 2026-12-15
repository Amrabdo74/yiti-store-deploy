import type { AdminCommissionInvoiceDetail } from "@/lib/api/admin";
import { tableHead, tableWrap, td, th, when } from "../../ui";

/**
 * The commission invoice itself, the old commission_invoice.twig: the store's own
 * address block against the seller's, then the invoiced lines with their order id,
 * product, quantity, line total and the three commission columns, and the footer the
 * old page prints — shipping commission, the commission total, and the seller coupon
 * only when it is not zero. The same body is used by the screen and by its print view
 * so the printed sheet cannot drift from what the admin sees.
 *
 * The column words are the old Arabic file's own (منتج العمود, كمية العمود,
 * رقم التعريف الخاص بالطلب); they read oddly and are kept as they are.
 */
export function InvoiceBody({ invoice }: { invoice: AdminCommissionInvoiceDetail }) {
  const money = (value: number) =>
    `${invoice.currency.symbolLeft}${value.toFixed(invoice.currency.decimals)}${invoice.currency.symbolRight}`;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-semibold text-ink">فاتورة #{invoice.id}</h2>
        <span className="text-xs text-muted">تاريخ الإنشاء: {when(invoice.createdAt)}</span>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-lg border border-line p-3 text-sm leading-6">
          <div className="mb-1 text-xs text-muted">تفاصيل الأمر</div>
          <div className="font-semibold text-ink">{invoice.store.name}</div>
          {invoice.store.address ? <div className="whitespace-pre-line text-ink-soft">{invoice.store.address}</div> : null}
          {invoice.store.telephone ? (
            <div className="text-ink-soft">
              <b className="text-ink">الهاتف</b> {invoice.store.telephone}
            </div>
          ) : null}
          {invoice.store.email ? (
            <div className="text-ink-soft">
              <b className="text-ink">البريد الإلكتروني</b> {invoice.store.email}
            </div>
          ) : null}
          {invoice.store.url ? (
            <div className="text-ink-soft">
              <b className="text-ink">موقع الكتروني</b>{" "}
              <a href={invoice.store.url} className="text-info-700" dir="ltr">
                {invoice.store.url}
              </a>
            </div>
          ) : null}
        </div>

        <div className="rounded-lg border border-line p-3 text-sm leading-6">
          <div className="mb-1 text-xs text-muted">البائع</div>
          {invoice.seller ? (
            <>
              <div className="font-semibold text-ink">{invoice.seller.storeName}</div>
              <div className="text-ink-soft">
                {[invoice.seller.address, invoice.seller.city, invoice.seller.country, invoice.seller.zip]
                  .filter(Boolean)
                  .join(" ")}
              </div>
              {invoice.seller.phone ? (
                <div className="text-ink-soft">
                  <b className="text-ink">الهاتف</b> {invoice.seller.phone}
                </div>
              ) : null}
              {invoice.seller.email ? (
                <div className="text-ink-soft">
                  <b className="text-ink">البريد الإلكتروني</b> {invoice.seller.email}
                </div>
              ) : null}
              {/* The old invoice prints the seller's VAT line from a customer custom field named
                  «ضريبة الشراء». This store has no such field and no seller holds a value, so the
                  old screen shows the label with nothing after it — the same here, not hidden. */}
              <div className="text-ink-soft">
                <b className="text-ink">ضريبة الشراء</b>
              </div>
            </>
          ) : (
            <div className="text-muted">—</div>
          )}
        </div>
      </div>

      <div className={tableWrap}>
        <table className="w-full text-sm">
          <thead className={tableHead}>
            <tr>
              <th className={th}>رقم التعريف الخاص بالطلب</th>
              <th className={th}>منتج العمود</th>
              <th className={th}>كمية العمود</th>
              <th className={th}>اجمالي المنتج</th>
              <th className={th}>نسبة الالعمولات</th>
              <th className={th}>اللجنة الثابتة</th>
              <th className={th}>مجموع اللجنة</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {invoice.lines.map((line, index) => (
              <tr key={`${line.orderId}-${index}`}>
                <td className={td} data-label="رقم التعريف الخاص بالطلب" dir="ltr">{line.orderId}</td>
                <td className={td} data-label="منتج العمود">{line.productName}</td>
                <td className={td} data-label="كمية العمود" dir="ltr">{line.quantity}</td>
                <td className={td} data-label="اجمالي المنتج" dir="ltr">{money(line.priceTotal)}</td>
                <td className={td} data-label="نسبة الالعمولات" dir="ltr">{line.commissionPercent}%</td>
                <td className={td} data-label="اللجنة الثابتة" dir="ltr">{money(line.commissionFixed)}</td>
                <td className={td} data-label="مجموع اللجنة" dir="ltr">{money(line.totalCommission)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td className={td} colSpan={6}>لجنة الشحن</td>
              <td className={td} dir="ltr">{money(invoice.totals.shippingCommission)}</td>
            </tr>
            <tr>
              <td className={`${td} font-semibold`} colSpan={6}>مجموع اللجنة</td>
              <td className={`${td} font-semibold`} dir="ltr">{money(invoice.totals.commission)}</td>
            </tr>
            {invoice.totals.coupon !== 0 ? (
              <tr>
                <td className={td} colSpan={6}>Seller Coupon</td>
                <td className={td} dir="ltr">{money(invoice.totals.coupon)}</td>
              </tr>
            ) : null}
          </tfoot>
        </table>
      </div>

      <div className="rounded-lg border border-line p-3 text-sm leading-6">
        <div className="mb-1 font-semibold text-ink">المدفوعات</div>
        <div className="text-ink-soft">
          <b className="text-ink">مجموع المبلغ المستحق الدفع</b>: {money(invoice.totalPayAmount)}
        </div>
        {invoice.paymentStatus ? (
          <div className="text-ink-soft">
            <b className="text-ink">حالة السداد</b>: {invoice.paymentStatus}
          </div>
        ) : null}
      </div>
    </div>
  );
}
