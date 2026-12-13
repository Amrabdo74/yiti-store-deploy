import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { adminInformationPages, adminState } from "@/lib/api/admin";
import { EmptyState, PageHeader, tableHead, tableWrap, td, th } from "../ui";

export const metadata: Metadata = { title: "معلومات" };
export const instant = false;

/**
 * The information pages, in the old admin's own columns: the title, its sort
 * order and the way into the editor.
 */
export default async function PagesPage() {
  const state = await adminState();
  if (!state) redirect("/admin/login");
  if (state.setupRequired) redirect("/admin/setup");
  if (!state.signedIn) redirect("/admin/login");

  let rows: Awaited<ReturnType<typeof adminInformationPages>> = [];
  let failed = false;
  try {
    rows = await adminInformationPages();
  } catch (failure) {
    if (failure instanceof ApiError && failure.status === 401) redirect("/admin/login");
    failed = true;
  }

  return (
    <div className="space-y-4">
      <PageHeader title="معلومات" meta={`${rows.length} صفحة — النص بيظهر في المتجر فورًا بعد الحفظ`} />

      {failed ? (
        <p className="text-sm text-accent-600">تعذّر تحميل الصفحات.</p>
      ) : rows.length === 0 ? (
        <EmptyState>مفيش صفحات معلومات في المتجر.</EmptyState>
      ) : (
        <div className={tableWrap}>
          <table className="w-full text-sm">
            <thead className={tableHead}>
              <tr>
                <th className={th}>عنوان المعلومات</th>
                <th className={th}>ترتيب الفرز</th>
                <th className={th}>تحرير</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map((row) => {
                const arabic = row.languages.find((language) => language.code === "ar") ?? row.languages[0];
                return (
                  <tr key={row.id}>
                    <td className={`${td} text-ink`} data-label="عنوان المعلومات">
                      {arabic?.title || `صفحة ${row.id}`}
                    </td>
                    <td className={`${td} text-ink-soft`} dir="ltr" data-label="ترتيب الفرز">
                      {row.sortOrder}
                    </td>
                    <td className={td} data-label="تحرير">
                      <Link href={`/admin/pages/${row.id}`} className="text-brand-700 hover:underline">
                        تحرير
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
