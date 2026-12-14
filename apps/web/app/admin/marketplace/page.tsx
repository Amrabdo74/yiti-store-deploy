import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { adminState } from "@/lib/api/admin";
import { EmptyState, PageHeader, SectionTitle, btnPrimary, fieldLabel, input, tableHead, tableWrap, th } from "../ui";

export const metadata: Metadata = { title: "شراء الإضافات" };
export const instant = false;

/** شراء الإضافات: the old marketplace screen's search and type filter, honestly empty. */
export default async function MarketplacePage() {
  const state = await adminState();
  if (!state) redirect("/admin/login");
  if (state.setupRequired) redirect("/admin/setup");
  if (!state.signedIn) redirect("/admin/login");

  return (
    <div className="space-y-4">
      <PageHeader title="شراء الإضافات" />

      <div className="rounded-[var(--radius-card)] border border-line bg-white p-4">
        <p className="text-xs text-muted">
          سوق إضافات OpenCart مش متوصل بالمتجر الجديد، فمفيش حزم تتباع أو تتثبت من هنا. اللي المتجر محتاجه من
          إضافات بقى جزء من التطبيق وبينزل مع النشر.
        </p>
        <form className="mt-3 grid gap-3 sm:grid-cols-3">
          <label className="block space-y-1 sm:col-span-2">
            <span className={fieldLabel}>البحث</span>
            <input name="filter_search" className={input} disabled />
          </label>
          <label className="block space-y-1">
            <span className={fieldLabel}>النوع</span>
            <select name="filter_type" className={input} disabled>
              <option>الكل</option>
            </select>
          </label>
          <div className="sm:col-span-3">
            <button type="submit" className={btnPrimary} disabled>تصفية</button>
          </div>
        </form>
      </div>

      <div className="rounded-[var(--radius-card)] border border-line bg-white p-4">
        <SectionTitle>الإضافات</SectionTitle>
        <EmptyState>مفيش إضافات معروضة، لأن السوق مش متوصل.</EmptyState>
        <div className={`${tableWrap} mt-3`}>
          <table className="w-full text-sm">
            <thead className={tableHead}>
              <tr>
                <th className={th}>الاسم</th>
                <th className={th}>النوع</th>
                <th className={th}>السعر</th>
                <th className={th}>إجراء</th>
              </tr>
            </thead>
            <tbody />
          </table>
        </div>
      </div>
    </div>
  );
}
