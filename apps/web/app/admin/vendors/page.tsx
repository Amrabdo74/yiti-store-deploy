import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { adminState, adminVendors } from "@/lib/api/admin";
import {
  EmptyState,
  PageHeader,
  StatusPill,
  btnSecondary,
  input,
  tableHead,
  tableWrap,
  td,
  th,
  trHover,
  when,
} from "../ui";

export const metadata: Metadata = { title: "البائعون" };
export const instant = false;

type Props = { searchParams: Promise<{ q?: string; published?: string; page?: string }> };

/** The shops PurpleTree already holds, with what each one has sold. */
export default async function AdminVendorsPage({ searchParams }: Props) {
  const state = await adminState();
  if (!state) redirect("/admin/login");
  if (state.setupRequired) redirect("/admin/setup");
  if (!state.signedIn) redirect("/admin/login");

  const { q, published, page } = await searchParams;
  const current = Math.max(1, Number(page ?? "1") || 1);

  let data: Awaited<ReturnType<typeof adminVendors>> | null = null;
  let failed = false;
  try {
    data = await adminVendors({ q, published, page: current });
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) redirect("/admin/login");
    failed = true;
  }

  const perPage = 25;
  const pages = data ? Math.max(1, Math.ceil(data.total / perPage)) : 1;
  const rows = data?.items ?? [];
  const href = (nextPage: number) =>
    `/admin/vendors?${new URLSearchParams({
      ...(q ? { q } : {}),
      ...(published ? { published } : {}),
      page: String(nextPage),
    }).toString()}`;

  return (
    <div className="space-y-4">
      <PageHeader
        title="البائعون"
        meta={data ? `${data.total.toLocaleString("en-OM")} متجر` : undefined}
        action={<Link href="/admin" className={btnSecondary}>رجوع للوحة</Link>}
      />

      <form className="flex flex-wrap items-end gap-2" action="/admin/vendors">
        <label className="block">
          <span className="mb-1 block text-xs text-muted">بحث</span>
          <input name="q" defaultValue={q ?? ""} placeholder="اسم المتجر أو بريده" className={input} />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs text-muted">الحالة</span>
          <select name="published" defaultValue={published ?? ""} className={input}>
            <option value="">الكل</option>
            <option value="1">منشور</option>
            <option value="0">مش منشور</option>
          </select>
        </label>
        <button type="submit" className={btnSecondary}>تصفية</button>
      </form>

      {failed ? (
        <EmptyState>تعذّر قراءة قائمة البائعين الآن. جرّب تحديث الصفحة.</EmptyState>
      ) : rows.length === 0 ? (
        <EmptyState>مفيش متاجر مطابقة.</EmptyState>
      ) : (
        <div className={tableWrap}>
          <table className="w-full text-sm">
            <thead className={tableHead}>
              <tr>
                <th className={th}>المتجر</th>
                <th className={th}>البائع</th>
                <th className={th}>المنتجات</th>
                <th className={th}>الأوردرات</th>
                <th className={th}>الحالة</th>
                <th className={th}>اتفتح</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.storeId} className={trHover}>
                  <td className={td} data-label="المتجر">
                    <Link href={`/admin/vendors/${row.storeId}`} className="font-medium text-brand-800 hover:underline">
                      {row.storeName || `متجر #${row.storeId}`}
                    </Link>
                    <span className="block text-xs text-muted" dir="ltr">{row.email}</span>
                  </td>
                  <td className={td} data-label="البائع">{row.owner || "—"}</td>
                  <td className={td} data-label="المنتجات">{row.products.toLocaleString("en-OM")}</td>
                  <td className={td} data-label="الأوردرات">{row.orders.toLocaleString("en-OM")}</td>
                  <td className={td} data-label="الحالة">
                    {row.removed ? (
                      <StatusPill tone="danger">متشال</StatusPill>
                    ) : row.published ? (
                      <StatusPill tone="ok">منشور</StatusPill>
                    ) : (
                      <StatusPill tone="warn">مستني موافقة</StatusPill>
                    )}
                  </td>
                  <td className={td} data-label="اتفتح">{when(row.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {pages > 1 ? (
        <div className="flex items-center justify-between text-sm">
          {current > 1 ? (
            <Link href={href(current - 1)} className={btnSecondary}>السابق</Link>
          ) : (
            <span />
          )}
          <span className="text-xs text-muted">
            صفحة {current} من {pages}
          </span>
          {current < pages ? <Link href={href(current + 1)} className={btnSecondary}>التالي</Link> : <span />}
        </div>
      ) : null}
    </div>
  );
}
