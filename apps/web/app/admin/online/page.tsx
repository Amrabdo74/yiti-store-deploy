import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { adminOnline, adminState } from "@/lib/api/admin";
import { EmptyState, PageHeader, btnSecondary, input, tableHead, tableWrap, td, th, when } from "../ui";

export const metadata: Metadata = { title: "تقرير المتواجدون الآن" };
export const instant = false;

type Props = { searchParams: Promise<{ ip?: string; customer?: string }> };

/** المتواجدون الآن: the old report's five columns and its filters. */
export default async function AdminOnlinePage({ searchParams }: Props) {
  const state = await adminState();
  if (!state) redirect("/admin/login");
  if (state.setupRequired) redirect("/admin/setup");
  if (!state.signedIn) redirect("/admin/login");
  const { ip, customer } = await searchParams;

  let items: Awaited<ReturnType<typeof adminOnline>>["items"] = [];
  let failed = false;
  try {
    items = (await adminOnline({ ip, customer })).items;
  } catch (failure) {
    if (failure instanceof ApiError && failure.status === 401) redirect("/admin/login");
    failed = true;
  }

  return (
    <div className="space-y-4">
      <PageHeader title="تقرير المتواجدون الآن" meta={`${items.length} زائر`} />

      <form className="flex flex-wrap items-end gap-2" action="/admin/online">
        <label className="block">
          <span className="mb-1 block text-xs text-muted">الآي بي - IP</span>
          <input name="ip" defaultValue={ip ?? ""} dir="ltr" className={input} />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs text-muted">العميل</span>
          <input name="customer" defaultValue={customer ?? ""} className={input} />
        </label>
        <button type="submit" className={btnSecondary}>
          منقي
        </button>
      </form>

      {failed ? (
        <EmptyState>تعذّر قراءة التقرير الآن. جرّب تحديث الصفحة.</EmptyState>
      ) : items.length === 0 ? (
        <EmptyState>مفيش زوار على المتجر دلوقتي.</EmptyState>
      ) : (
        <div className={tableWrap}>
          <table className="w-full text-sm">
            <thead className={tableHead}>
              <tr>
                <th className={th}>الآي بي - IP</th>
                <th className={th}>العميل</th>
                <th className={th}>آخر صفحة تم زيارتها</th>
                <th className={th}>المرجع</th>
                <th className={th}>آخر نقرة</th>
              </tr>
            </thead>
            <tbody>
              {items.map((row, index) => (
                <tr key={`${row.ip}-${index}`}>
                  <td className={`${td} tabular-nums`} dir="ltr">{row.ip}</td>
                  <td className={td}>{row.customer || "زائر"}</td>
                  <td className={`${td} max-w-md truncate text-xs`} dir="ltr" title={row.url}>{row.url}</td>
                  <td className={`${td} max-w-xs truncate text-xs text-muted`} dir="ltr" title={row.referer}>{row.referer || "—"}</td>
                  <td className={`${td} whitespace-nowrap text-xs text-muted`} dir="ltr">{when(row.lastClick)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
