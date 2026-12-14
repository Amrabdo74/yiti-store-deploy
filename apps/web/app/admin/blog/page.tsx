import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { ApiError } from "@/lib/api/client";
import { adminBlogDelete, adminBlogRows, adminState } from "@/lib/api/admin";
import { EmptyState, PageHeader, StatusPill, btnPrimary, btnSecondary, tableHead, tableWrap, td, th } from "../ui";

export const metadata: Metadata = { title: "المدونة" };
export const instant = false;

type Props = { searchParams: Promise<{ ok?: string; error?: string }> };

function day(value: string | null) {
  if (!value) return "—";
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? "—" : parsed.toISOString().slice(0, 10);
}

/** The storefront blog's posts — the old admin's المدونة list. */
export default async function AdminBlogPage({ searchParams }: Props) {
  const state = await adminState();
  if (!state) redirect("/admin/login");
  if (state.setupRequired) redirect("/admin/setup");
  if (!state.signedIn) redirect("/admin/login");

  const { ok, error } = await searchParams;

  let rows: Awaited<ReturnType<typeof adminBlogRows>>["rows"] = [];
  let failed = false;
  try {
    rows = (await adminBlogRows()).rows;
  } catch (failure) {
    if (failure instanceof ApiError && failure.status === 401) redirect("/admin/login");
    failed = true;
  }

  async function remove(formData: FormData) {
    "use server";
    const id = Number(String(formData.get("id") ?? "0")) || 0;
    try {
      await adminBlogDelete(id);
    } catch {
      redirect("/admin/blog?error=1");
    }
    revalidatePath("/admin/blog");
    redirect("/admin/blog?ok=deleted");
  }

  return (
    <div className="space-y-4">
      <PageHeader title="المدونة" meta={`${rows.length} مقال`} />
      {ok ? <p className="text-xs text-brand-700">{ok === "deleted" ? "تم حذف المقال." : "تم حفظ المقال."}</p> : null}
      {error ? <p className="text-xs text-accent-600">تعذّر تنفيذ العملية.</p> : null}

      <div className="flex gap-2">
        <Link href="/admin/blog/new" className={btnPrimary}>
          إضافة مقال
        </Link>
      </div>

      {failed ? (
        <p className="text-sm text-accent-600">تعذّر قراءة المقالات من الخدمة.</p>
      ) : rows.length === 0 ? (
        <EmptyState>مفيش مقالات لسه.</EmptyState>
      ) : (
        <div className={tableWrap}>
          <table className="w-full text-sm">
            <thead className={tableHead}>
              <tr>
                <th className={th}>العنوان</th>
                <th className={th}>الأقسام</th>
                <th className={th}>التاريخ</th>
                <th className={th}>المشاهدات</th>
                <th className={th}>الحالة</th>
                <th className={th}>الإجراء</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map((row) => (
                <tr key={row.id}>
                  <td className={td} data-label="العنوان">{row.title}</td>
                  <td className={td} data-label="الأقسام">
                    {row.categories.length > 0 ? row.categories.map((category) => category.name).join("، ") : "—"}
                  </td>
                  <td className={td} data-label="التاريخ" dir="ltr">{day(row.dateCreated)}</td>
                  <td className={td} data-label="المشاهدات" dir="ltr">{row.views}</td>
                  <td className={td} data-label="الحالة">
                    <StatusPill tone={row.status ? "ok" : "neutral"}>{row.status ? "منشور" : "مسودة"}</StatusPill>
                  </td>
                  <td className={td} data-label="الإجراء">
                    <div className="flex items-center gap-2">
                      <Link href={`/admin/blog/${row.id}`} className={btnSecondary}>
                        تحرير
                      </Link>
                      <form action={remove}>
                        <input type="hidden" name="id" value={row.id} />
                        <button type="submit" className={btnSecondary}>
                          حذف
                        </button>
                      </form>
                    </div>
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
