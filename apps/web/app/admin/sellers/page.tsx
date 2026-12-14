import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { adminSellers, adminState } from "@/lib/api/admin";
import { EmptyState, PageHeader, StatusPill, btnPrimary, btnSecondary, input, tableHead, tableWrap, td, th, trHover, when } from "../ui";

export const metadata: Metadata = { title: "البائعون" };
export const instant = false;

type Props = { searchParams: Promise<{ q?: string; status?: string; subscribed?: string; page?: string }> };

/** The old البائع screen: every seller with their shop, in its own columns. */
export default async function AdminSellersPage({ searchParams }: Props) {
  const state = await adminState();
  if (!state) redirect("/admin/login");
  if (state.setupRequired) redirect("/admin/setup");
  if (!state.signedIn) redirect("/admin/login");

  const { q, status, subscribed, page } = await searchParams;
  const current = Math.max(1, Number(page ?? "1") || 1);

  let data: Awaited<ReturnType<typeof adminSellers>> | null = null;
  let failed = false;
  try {
    data = await adminSellers({ q, status, subscribed, page: current });
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) redirect("/admin/login");
    failed = true;
  }

  const perPage = 20;
  const pages = data ? Math.max(1, Math.ceil(data.total / perPage)) : 1;
  const rows = data?.items ?? [];
  const href = (nextPage: number) =>
    `/admin/sellers?${new URLSearchParams({
      ...(q ? { q } : {}),
      ...(status ? { status } : {}),
      ...(subscribed ? { subscribed } : {}),
      page: String(nextPage),
    }).toString()}`;

  return (
    <div className="space-y-4">
      <PageHeader
        title="البائعون"
        meta={data ? `${data.total.toLocaleString("en-OM")} بائع` : undefined}
        action={
          <div className="flex items-center gap-2">
            {/* The old list's add button: a bare plus that opens the customer form. */}
            <Link href="/admin/customers/add" className={btnPrimary} title="أضف" aria-label="أضف">
              +
            </Link>
            <Link href="/admin" className={btnSecondary}>
              رجوع للوحة
            </Link>
          </div>
        }
      />

      <form className="flex flex-wrap items-end gap-2" action="/admin/sellers">
        <label className="block">
          <span className="mb-1 block text-xs text-muted">اسم البائع</span>
          <input name="q" defaultValue={q ?? ""} placeholder="الاسم أو البريد" className={input} />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs text-muted">الحالة</span>
          <select name="status" defaultValue={status ?? ""} className={input}>
            <option value="">الكل</option>
            <option value="1">تمكين</option>
            <option value="0">معاق</option>
          </select>
        </label>
        <label className="block">
          <span className="mb-1 block text-xs text-muted">حالة الاشتراك</span>
          <select name="subscribed" defaultValue={subscribed ?? ""} className={input}>
            <option value="">الكل</option>
            <option value="1">المشترك</option>
            <option value="0">غير مشترك</option>
          </select>
        </label>
        <button type="submit" className={btnSecondary}>منقي</button>
      </form>

      {failed ? (
        <EmptyState>تعذّر قراءة قائمة البائعين الآن. جرّب تحديث الصفحة.</EmptyState>
      ) : rows.length === 0 ? (
        <EmptyState>مفيش بائعين مطابقين.</EmptyState>
      ) : (
        <div className={tableWrap}>
          <table className="w-full text-sm">
            <thead className={tableHead}>
              <tr>
                <th className={th}>اسم البائع</th>
                <th className={th}>البريد الإلكتروني</th>
                <th className={th}>الحالة</th>
                <th className={th}>اسم المتجر</th>
                <th className={th}>تاريخ الإضافة</th>
                <th className={th}>عمل</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.sellerId} className={trHover}>
                  <td className={td} data-label="اسم البائع">
                    <Link href={`/admin/customers/${row.sellerId}`} className="font-medium text-brand-800 hover:underline">
                      {row.name || `بائع #${row.sellerId}`}
                    </Link>
                  </td>
                  <td className={td} data-label="البريد الإلكتروني" dir="ltr">{row.email || "—"}</td>
                  <td className={td} data-label="الحالة">
                    {row.status ? <StatusPill tone="ok">تمكين</StatusPill> : <StatusPill tone="warn">معاق</StatusPill>}
                  </td>
                  <td className={td} data-label="اسم المتجر">{row.store || "—"}</td>
                  <td className={td} data-label="تاريخ الإضافة">{when(row.dateAdded)}</td>
                  <td className={td} data-label="عمل">
                    <div className="flex flex-wrap items-center gap-3 text-xs">
                      {/* The old row's five actions, in its order: خطة, عرض الاشتراك, إرسال رسالة, تحرير, حذف. */}
                      <Link href={`/admin/sellers/${row.sellerId}/plan/new`} className="text-brand-700 hover:underline">
                        خطة
                      </Link>
                      <Link href={`/admin/sellers/${row.sellerId}/plan`} className="text-brand-700 hover:underline">
                        عرض الاشتراك
                      </Link>
                      <Link href={`/admin/sellers/${row.sellerId}/message`} className="text-brand-700 hover:underline">
                        إرسال رسالة
                      </Link>
                      <Link href={`/admin/customers/${row.sellerId}`} className="text-brand-700 hover:underline">
                        تحرير
                      </Link>
                      <Link href={`/admin/sellers/${row.sellerId}/delete`} className="text-danger-700 hover:underline">
                        حذف
                      </Link>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {pages > 1 ? (
        <div className="flex items-center justify-between text-sm">
          {current > 1 ? <Link href={href(current - 1)} className={btnSecondary}>السابق</Link> : <span />}
          <span className="text-xs text-muted">صفحة {current} من {pages}</span>
          {current < pages ? <Link href={href(current + 1)} className={btnSecondary}>التالي</Link> : <span />}
        </div>
      ) : null}
    </div>
  );
}
