import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { adminState } from "@/lib/api/admin";
import { EmptyState, PageHeader, SectionTitle, fieldLabel, input, tableHead, tableWrap, td, th } from "../ui";

export const metadata: Metadata = { title: "مثبت الموديولات" };
export const instant = false;

/** مثبت الموديولات: the old screen's fields and buttons, over what this store actually installs. */
export default async function InstallerPage() {
  const state = await adminState();
  if (!state) redirect("/admin/login");
  if (state.setupRequired) redirect("/admin/setup");
  if (!state.signedIn) redirect("/admin/login");

  return (
    <div className="space-y-4">
      <PageHeader title="مثبت الموديولات" />

      <div className="rounded-[var(--radius-card)] border border-line bg-white p-4">
        <SectionTitle>تحميل الإضافة</SectionTitle>
        <p className="mt-1 text-xs text-muted">
          المتجر الجديد مش بيثبّت حزم OpenCart (.ocmod.zip). الإضافات هنا أجزاء من التطبيق نفسه، وبتتدار من
          صفحة الإضافات ومعاها النشر. الزر موجود بشكل القديم، لكنه مش هيثبّت حزمة OpenCart.
        </p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="block space-y-1 sm:col-span-2">
            <span className={fieldLabel}>الملف</span>
            <input type="file" accept=".zip,.ocmod.zip" className={input} disabled />
          </label>
          <div className="sm:col-span-2">
            <button type="button" disabled className="rounded-[var(--radius-card)] bg-brand-600 px-4 py-2 text-sm text-white opacity-60">
              تحميل
            </button>
          </div>
        </div>
      </div>

      <div className="rounded-[var(--radius-card)] border border-line bg-white p-4">
        <SectionTitle>الإضافات المثبتة</SectionTitle>
        <EmptyState>مفيش حزم OpenCart مثبتة على المتجر الجديد.</EmptyState>
        <div className={`${tableWrap} mt-3`}>
          <table className="w-full text-sm">
            <thead className={tableHead}>
              <tr>
                <th className={th}>الاسم</th>
                <th className={th}>الإصدار</th>
                <th className={th}>الحالة</th>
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
