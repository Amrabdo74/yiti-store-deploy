import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { adminCoupons, adminState } from "@/lib/api/admin";
import { Notice, PageHeader, btnPrimary, btnSecondary, fieldLabel, input } from "../../ui";
import { deleteCoupon, updateCoupon } from "../actions";
import { DateField } from "../../date-field";

export const metadata: Metadata = { title: "تعديل كوبون" };
export const instant = false;

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ saved?: string; error?: string }>;
};

export default async function EditCouponPage({ params, searchParams }: Props) {
  const state = await adminState();
  if (!state) redirect("/admin/login");
  if (!state.signedIn) redirect("/admin/login");

  const { id: rawId } = await params;
  const id = Number(rawId);
  if (!Number.isInteger(id) || id <= 0) notFound();

  const { saved, error } = await searchParams;

  let rows: Awaited<ReturnType<typeof adminCoupons>> = [];
  try {
    rows = await adminCoupons();
  } catch (failure) {
    if (failure instanceof ApiError && failure.status === 401) redirect("/admin/login");
    throw failure;
  }
  const coupon = rows.find((row) => row.id === id);
  if (!coupon) notFound();

  const save = updateCoupon.bind(null, id);
  const remove = deleteCoupon.bind(null, id);

  return (
    <div className="space-y-4">
      <PageHeader
        title={`تعديل كوبون ${coupon.code}`}
        meta={`استُخدم ${coupon.usedCount} مرة`}
        action={
          <Link href="/admin/coupons" className={btnSecondary}>
            رجوع للكوبونات
          </Link>
        }
      />

      {saved ? <Notice>تم الحفظ.</Notice> : null}
      {error ? (
        <p className="rounded-[var(--radius-card)] border border-accent-100 bg-accent-100/40 px-3 py-2 text-sm text-accent-600">
          {error === "duplicate" ? "الكود ده مستخدم في كوبون تاني." : "تعذّر الحفظ. راجع البيانات."}
        </p>
      ) : null}

      <section className="rounded-[var(--radius-card)] border border-line bg-surface">
        <form action={save} className="grid gap-4 p-3.5 sm:grid-cols-2 lg:grid-cols-3">
          <label className="block">
            <p className="mb-3 text-xs text-muted sm:col-span-2 lg:col-span-3">Store Name: {coupon.storeName || "—"}</p>
            <span className={`mb-1 block ${fieldLabel}`}>اسم القسيمة</span>
            <input name="name" defaultValue={coupon.name} required maxLength={128} className={input} />
          </label>
          <label className="block">
            <span className={`mb-1 block ${fieldLabel}`}>الرمز</span>
            <input name="code" defaultValue={coupon.code} required maxLength={20} dir="ltr" className={`${input} uppercase`} />
          </label>
          <label className="block">
            <span className={`mb-1 block ${fieldLabel}`}>النوع</span>
            <select name="type" defaultValue={coupon.type} className={input}>
              <option value="P">نسبة %</option>
              <option value="F">مبلغ ثابت</option>
            </select>
          </label>
          <label className="block">
            <span className={`mb-1 block ${fieldLabel}`}>الخصم</span>
            <input name="discount" type="number" step="0.001" min="0" defaultValue={coupon.discount} required dir="ltr" className={input} />
          </label>
          <label className="block">
            <span className={`mb-1 block ${fieldLabel}`}>المبلغ الاجمالي</span>
            <input name="total" type="number" step="0.001" min="0" defaultValue={coupon.total} dir="ltr" className={input} />
          </label>
          <label className="block">
            <span className={`mb-1 block ${fieldLabel}`}>عدد مرات الاستخدام للكوبون</span>
            <input name="usesTotal" type="number" min="0" defaultValue={coupon.usesTotal} dir="ltr" className={input} />
          </label>
          <label className="block">
            <span className={`mb-1 block ${fieldLabel}`}>عدد مرات الاستخدام للعميل</span>
            <input name="usesCustomer" defaultValue={coupon.usesCustomer} maxLength={11} dir="ltr" className={input} />
          </label>
          <label className="block">
            <span className={`mb-1 block ${fieldLabel}`}>تاريخ البداية</span>
            <DateField name="dateStart" label="تاريخ البداية" defaultValue={coupon.dateStart} />
          </label>
          <label className="block">
            <span className={`mb-1 block ${fieldLabel}`}>تاريخ النهاية</span>
            <DateField name="dateEnd" label="تاريخ النهاية" defaultValue={coupon.dateEnd} />
          </label>
          <div className="flex flex-wrap items-center gap-4 border-t border-line pt-3 sm:col-span-2 lg:col-span-3">
            <label className="flex items-center gap-2 text-sm text-ink-soft">
              <input type="checkbox" name="status" defaultChecked={coupon.status} className="size-4" />
              مفعّل
            </label>
            <label className="flex items-center gap-2 text-sm text-ink-soft">
              <input type="checkbox" name="shipping" defaultChecked={coupon.shipping} className="size-4" />
              يشمل الشحن
            </label>
            <label className="flex items-center gap-2 text-sm text-ink-soft">
              <input type="checkbox" name="logged" defaultChecked={coupon.logged} className="size-4" />
              مسجّل الدخول فقط
            </label>
            <button type="submit" className={btnPrimary}>
              حفظ
            </button>
          </div>
        </form>
      </section>

      <section className="rounded-[var(--radius-card)] border border-accent-100 bg-accent-100/30">
        <div className="flex flex-wrap items-center justify-between gap-3 p-3.5">
          <p className="text-xs text-ink-soft">مسح الكوبون بيمسح سجل استخدامه كمان.</p>
          <form action={remove}>
            <button type="submit" className="rounded-[var(--radius-control)] border border-accent-500/40 bg-surface px-3 py-1.5 text-xs font-medium text-accent-600 hover:bg-accent-100">
              حذف الكوبون
            </button>
          </form>
        </div>
      </section>
    </div>
  );
}
