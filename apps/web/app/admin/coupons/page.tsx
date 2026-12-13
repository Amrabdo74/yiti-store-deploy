import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { adminCoupons, adminState } from "@/lib/api/admin";
import { EmptyState, Notice, PageHeader, StatusPill, btnPrimary, btnSecondary, fieldLabel, input, tableHead, tableWrap, td, th } from "../ui";
import { createCoupon } from "./actions";
import { DateField } from "../date-field";

export const metadata: Metadata = { title: "قسيمة التخفيض" };
export const instant = false;

type Props = { searchParams: Promise<{ saved?: string; error?: string }> };

/** Percent or a fixed amount, the way the store's own coupon row stores it. */
function discountLabel(row: { type: "P" | "F"; discount: number }): string {
  return row.type === "P" ? `${row.discount}%` : `${row.discount.toFixed(3)} ر.ع.`;
}

export default async function CouponsPage({ searchParams }: Props) {
  const state = await adminState();
  if (!state) redirect("/admin/login");
  if (state.setupRequired) redirect("/admin/setup");
  if (!state.signedIn) redirect("/admin/login");

  const { saved, error } = await searchParams;

  let rows: Awaited<ReturnType<typeof adminCoupons>> = [];
  let failed = false;
  try {
    rows = await adminCoupons();
  } catch (failure) {
    if (failure instanceof ApiError && failure.status === 401) redirect("/admin/login");
    failed = true;
  }

  return (
    <div className="space-y-4">
      <PageHeader title="قسيمة التخفيض" meta={`${rows.length} قسيمة`} />

      {saved ? <Notice>تم الحفظ.</Notice> : null}
      {error ? (
        <p className="rounded-[var(--radius-card)] border border-accent-100 bg-accent-100/40 px-3 py-2 text-sm text-accent-600">
          {error === "duplicate" ? "الكود ده مستخدم في كوبون تاني." : "تعذّر تنفيذ العملية. راجع البيانات وجرّب تاني."}
        </p>
      ) : null}

      <section className="rounded-[var(--radius-card)] border border-line bg-surface">
        <div className="border-b border-line px-3.5 py-2.5">
          <h2 className="text-sm font-semibold text-ink">إضافة كوبون</h2>
        </div>
        <form action={createCoupon} className="grid gap-4 p-3.5 sm:grid-cols-2 lg:grid-cols-3">
          <label className="block">
            <span className={`mb-1 block ${fieldLabel}`}>الاسم</span>
            <input name="name" required maxLength={128} className={input} />
          </label>
          <label className="block">
            <span className={`mb-1 block ${fieldLabel}`}>الكود</span>
            <input name="code" required maxLength={20} dir="ltr" className={`${input} uppercase`} />
          </label>
          <label className="block">
            <span className={`mb-1 block ${fieldLabel}`}>نوع الخصم</span>
            <select name="type" defaultValue="P" className={input}>
              <option value="P">نسبة %</option>
              <option value="F">مبلغ ثابت</option>
            </select>
          </label>
          <label className="block">
            <span className={`mb-1 block ${fieldLabel}`}>القيمة</span>
            <input name="discount" type="number" step="0.001" min="0" required dir="ltr" className={input} />
          </label>
          <label className="block">
            <span className={`mb-1 block ${fieldLabel}`}>أقل مبلغ للطلب</span>
            <input name="total" type="number" step="0.001" min="0" defaultValue="0" dir="ltr" className={input} />
          </label>
          <label className="block">
            <span className={`mb-1 block ${fieldLabel}`}>عدد الاستخدامات</span>
            <input name="usesTotal" type="number" min="0" defaultValue="0" dir="ltr" className={input} />
          </label>
          <DateField name="dateStart" label="من تاريخ" />
          <DateField name="dateEnd" label="إلى تاريخ" />
          <div className="flex flex-wrap items-center gap-4 border-t border-line pt-3 sm:col-span-2 lg:col-span-3">
            <label className="flex items-center gap-2 text-sm text-ink-soft">
              <input type="checkbox" name="status" defaultChecked className="size-4" />
              مفعّل
            </label>
            <label className="flex items-center gap-2 text-sm text-ink-soft">
              <input type="checkbox" name="shipping" className="size-4" />
              يشمل الشحن
            </label>
            <label className="flex items-center gap-2 text-sm text-ink-soft">
              <input type="checkbox" name="logged" className="size-4" />
              مسجّل الدخول فقط
            </label>
            <button type="submit" className={btnPrimary}>
              إضافة
            </button>
          </div>
        </form>
      </section>

      {failed ? (
        <p className="text-sm text-accent-600">تعذّر تحميل الكوبونات.</p>
      ) : rows.length === 0 ? (
        <EmptyState>مفيش كوبونات في المتجر.</EmptyState>
      ) : (
        <div className={tableWrap}>
          <table className="w-full text-sm">
            <thead className={tableHead}>
              <tr>
                <th className={th}>Store Name</th>
                <th className={th}>اسم القسيمة</th>
                <th className={th}>الرمز</th>
                <th className={th}>الخصم</th>
                <th className={th}>تاريخ البداية</th>
                <th className={th}>تاريخ النهاية</th>
                <th className={th}>الحالة</th>
                <th className={th}>تحرير</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map((row) => (
                <tr key={row.id}>
                  <td className={`${td} text-ink-soft`} data-label="Store Name">{row.storeName || "—"}</td>
                  <td className={`${td} text-ink`} data-label="اسم القسيمة">
                    {row.name}
                    <span className="block text-xs text-muted">
                      استُخدم {row.usedCount}
                      {row.usesTotal > 0 ? ` / ${row.usesTotal}` : ""}
                    </span>
                  </td>
                  <td className={`${td} text-ink-soft`} dir="ltr" data-label="الرمز">{row.code}</td>
                  <td className={`${td} text-ink-soft`} data-label="الخصم">{discountLabel(row)}</td>
                  <td className={`${td} whitespace-nowrap text-ink-soft`} dir="ltr" data-label="تاريخ البداية">
                    {row.dateStart ?? "—"}
                  </td>
                  <td className={`${td} whitespace-nowrap text-ink-soft`} dir="ltr" data-label="تاريخ النهاية">
                    {row.dateEnd ?? "—"}
                  </td>
                  <td className={td} data-label="الحالة">
                    <StatusPill tone={row.status ? "ok" : "neutral"}>{row.status ? "مفعّل" : "مقفول"}</StatusPill>
                  </td>
                  <td className={td} data-label="تحرير">
                    <Link href={`/admin/coupons/${row.id}`} className="text-brand-700 hover:underline">
                      تحرير
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
