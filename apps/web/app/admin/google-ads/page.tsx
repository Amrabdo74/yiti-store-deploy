import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { adminState } from "@/lib/api/admin";
import { EmptyState, PageHeader, fieldLabel, input, tableHead, tableWrap, td, th } from "../ui";

export const metadata: Metadata = { title: "إعلانات جوجل" };
export const instant = false;

/** The labels the old screen prints for a product's advertising state. */
const LABELS = ["معتمد", "مرفوض", "قيد المراجعة", "غير مسند"];

/** إعلانات جوجل: the old screen's columns, filters and buttons, over a store with no Google Ads link. */
export default async function GoogleAdsPage() {
  const state = await adminState();
  if (!state) redirect("/admin/login");
  if (state.setupRequired) redirect("/admin/setup");
  if (!state.signedIn) redirect("/admin/login");

  return (
    <div className="space-y-4">
      <PageHeader title="إعلانات جوجل" />

      <div className="rounded-[var(--radius-card)] border border-line bg-white p-4">
        <p className="text-xs text-muted">
          حساب Google Ads مش متوصل بالمتجر الجديد. الشاشة دي بتحمل نفس أعمدة وأزرار القديم، لكن مفيش منتجات
          متصلة بحملة ولا أرقام نقرات وتكلفة تتحسب، والأزرار مش هتعمل حاجة لحد ما الحساب يتوصل.
        </p>
        <form className="mt-3 grid gap-3 sm:grid-cols-4">
          <label className="block space-y-1">
            <span className={fieldLabel}>البحث</span>
            <input className={input} disabled />
          </label>
          <label className="block space-y-1">
            <span className={fieldLabel}>الحالة</span>
            <select className={input} disabled>
              <option>الكل</option>
              {LABELS.map((label) => (
                <option key={label}>{label}</option>
              ))}
            </select>
          </label>
          <label className="block space-y-1">
            <span className={fieldLabel}>القسم</span>
            <select className={input} disabled>
              <option>الكل</option>
            </select>
          </label>
          <div className="flex items-end">
            <button type="button" disabled className="rounded-[var(--radius-card)] border border-line px-4 py-2 text-sm text-ink-soft opacity-60">
              تصفية
            </button>
          </div>
        </form>
        <div className="mt-3 flex flex-wrap gap-2">
          {["إعلن", "تطبيق الإعلان", "تعديل جماعي", "حقول جوجل", "تعيين حملات", "إظهار المشاكل"].map((label) => (
            <button
              key={label}
              type="button"
              disabled
              className="rounded-[var(--radius-card)] border border-line px-3 py-1.5 text-xs text-ink-soft opacity-60"
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <EmptyState>مفيش منتجات متصلة بحملة إعلانية، لأن الحساب مش متوصل.</EmptyState>

      <div className={tableWrap}>
        <table className="w-full text-sm">
          <thead className={tableHead}>
            <tr>
              <th className={th}>الصورة</th>
              <th className={th}>اسم المنتج</th>
              <th className={th}>الموديل</th>
              <th className={th}>القسم</th>
              <th className={th}>الحالة</th>
              <th className={th}>النقرات</th>
              <th className={th}>مرات الظهور</th>
              <th className={th}>التكلفة</th>
              <th className={th}>التحويلات</th>
              <th className={th}>قيمة التحويل</th>
              <th className={th}>المشاكل</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className={`${td} text-xs text-muted`} colSpan={11}>—</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
