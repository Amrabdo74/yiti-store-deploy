import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { adminBackupTables, adminState } from "@/lib/api/admin";
import { EmptyState, ErrorNote, PageHeader, SectionTitle, fieldLabel, input } from "../ui";
import { TablePicker } from "./table-picker";

export const metadata: Metadata = { title: "نسخة احتياطية / استعادة" };
export const instant = false;

/** نسخة احتياطية / استعادة: the old screen's two tabs. */
export default async function BackupPage() {
  const state = await adminState();
  if (!state) redirect("/admin/login");
  if (state.setupRequired) redirect("/admin/setup");
  if (!state.signedIn) redirect("/admin/login");

  let tables: Awaited<ReturnType<typeof adminBackupTables>>["tables"] = [];
  let failed = false;
  try {
    ({ tables } = await adminBackupTables());
  } catch (failure) {
    if (failure instanceof ApiError && failure.status === 401) redirect("/admin/login");
    failed = true;
  }

  return (
    <div className="space-y-4">
      <PageHeader title="نسخة احتياطية / استعادة" meta={`${tables.length} جدول`} />

      <nav className="flex gap-2 text-xs">
        <span className="rounded-full bg-brand-600 px-3 py-1 text-white">نسخة احتياطية</span>
        <a href="#restore" className="rounded-full border border-line px-3 py-1 text-ink-soft">استعادة</a>
      </nav>

      {failed ? <ErrorNote>تعذّر قراءة جداول قاعدة البيانات.</ErrorNote> : null}
      {!failed && tables.length === 0 ? <EmptyState>مفيش جداول ظاهرة.</EmptyState> : null}

      <div className="rounded-[var(--radius-card)] border border-line bg-white p-4">
        <SectionTitle>تصدير</SectionTitle>
        <p className="mt-1 text-xs text-muted">
          النسخة بتنزل ملف SQL كامل: DROP و CREATE و INSERT لكل جدول تختاره، مفيش سقف لعدد الصفوف، وينفع يترجع
          لقاعدة MySQL زي ما هو. لو جدول مش مقروء التصدير بيفشل ويقول اسمه، مش بينزل ملف ناقص.
        </p>
        <div className="mt-3">
          <TablePicker tables={tables} />
        </div>
      </div>

      <div id="restore" className="rounded-[var(--radius-card)] border border-line bg-white p-4">
        <SectionTitle>استعادة</SectionTitle>
        <p className="mt-1 text-xs text-muted">
          الاستعادة مش مفعّلة في المتجر الجديد: قاعدة البيانات بتتغير من التطبيق نفسه، ورفع ملف SQL عليها مش مسموح.
          لو محتاج ترجّع بيانات، قول لنا الجدول والوقت وهنرجعهم من نسخة.
        </p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="block space-y-1">
            <span className={fieldLabel}>حالة التقدم</span>
            <input className={input} value="غير متاح" readOnly />
          </label>
          <label className="block space-y-1 sm:col-span-2">
            <span className={fieldLabel}>الملف</span>
            <input type="file" className={input} disabled />
          </label>
          <div className="sm:col-span-2">
            <button type="button" className={`${input} cursor-not-allowed opacity-60`} disabled>
              استعادة
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
