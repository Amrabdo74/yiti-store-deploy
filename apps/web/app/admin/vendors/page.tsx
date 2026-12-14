import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { ApiError } from "@/lib/api/client";
import { adminSetVendorsStatus, adminState, adminVendors } from "@/lib/api/admin";
import {
  EmptyState,
  ErrorNote,
  Notice,
  PageHeader,
  StatusPill,
  btnPrimary,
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

type Props = { searchParams: Promise<{ q?: string; published?: string; page?: string; ok?: string; error?: string }> };

/** The shops PurpleTree already holds, in the old المتاجر screen's own columns. */
export default async function AdminVendorsPage({ searchParams }: Props) {
  const state = await adminState();
  if (!state) redirect("/admin/login");
  if (state.setupRequired) redirect("/admin/setup");
  if (!state.signedIn) redirect("/admin/login");

  const { q, published, page, ok, error } = await searchParams;
  const current = Math.max(1, Number(page ?? "1") || 1);

  let data: Awaited<ReturnType<typeof adminVendors>> | null = null;
  let failed = false;
  try {
    data = await adminVendors({ q, published, page: current });
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) redirect("/admin/login");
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

  /** وافق / تعطيل: the old list sets one status for the whole selection. */
  async function decide(formData: FormData) {
    "use server";
    const ids = formData
      .getAll("ids")
      .map((value) => Number(value))
      .filter((value) => Number.isInteger(value) && value > 0);
    const status = String(formData.get("action")) === "approve";
    if (ids.length === 0) redirect(`/admin/vendors?error=${encodeURIComponent("اختار متجر الأول.")}`);
    try {
      await adminSetVendorsStatus(ids, status);
    } catch (failure) {
      if (failure instanceof ApiError) {
        redirect(`/admin/vendors?error=${encodeURIComponent(failure.message)}`);
      }
      throw failure;
    }
    revalidatePath("/admin/vendors");
    redirect(`/admin/vendors?ok=1`);
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="البائعون"
        meta={data ? `${data.total.toLocaleString("en-OM")} متجر` : undefined}
        action={<Link href="/admin" className={btnSecondary}>رجوع للوحة</Link>}
      />

      {error ? <ErrorNote>{error}</ErrorNote> : null}
      {ok ? <Notice>تم الحفظ.</Notice> : null}

      <form className="flex flex-wrap items-end gap-2" action="/admin/vendors">
        <label className="block">
          <span className="mb-1 block text-xs text-muted">اسم المتجر</span>
          <input name="q" defaultValue={q ?? ""} placeholder="اسم المتجر أو بريده" className={input} />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs text-muted">حالة المتجر</span>
          <select name="published" defaultValue={published ?? ""} className={input}>
            <option value="">الكل</option>
            <option value="1">تمكين</option>
            <option value="0">معاق</option>
          </select>
        </label>
        <button type="submit" className={btnSecondary}>منقي</button>
      </form>

      {failed ? (
        <EmptyState>تعذّر قراءة قائمة البائعين الآن. جرّب تحديث الصفحة.</EmptyState>
      ) : rows.length === 0 ? (
        <EmptyState>مفيش متاجر مطابقة.</EmptyState>
      ) : (
        <form action={decide}>
          <div className={tableWrap}>
            <table className="w-full text-sm">
              <thead className={tableHead}>
                <tr>
                  <th className={th}>
                    <input type="checkbox" className="size-4" aria-label="تحديد الكل" />
                  </th>
                  <th className={th}>اسم المتجر</th>
                  <th className={th}>البريد الإلكتروني للمتجر</th>
                  <th className={th}>هاتف المتجر</th>
                  <th className={th}>عنوان المحل</th>
                  <th className={th}>البائع اسم</th>
                  <th className={th}>حالة المتجر</th>
                  <th className={th}>تاريخ الإضافة</th>
                  <th className={th}>عمل</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.storeId} className={trHover}>
                    <td className={td}>
                      <input type="checkbox" name="ids" value={row.storeId} className="size-4" aria-label={row.storeName} />
                    </td>
                    <td className={td} data-label="اسم المتجر">
                      <Link
                        href={`/admin/vendors/${row.storeId}`}
                        className="font-medium text-brand-800 hover:underline"
                      >
                        {row.storeName || `متجر #${row.storeId}`}
                      </Link>
                    </td>
                    <td className={td} data-label="البريد الإلكتروني للمتجر" dir="ltr">
                      {row.email || "—"}
                    </td>
                    <td className={td} data-label="هاتف المتجر" dir="ltr">
                      {row.phone || "—"}
                    </td>
                    <td className={td} data-label="عنوان المحل">{row.address || "—"}</td>
                    <td className={td} data-label="البائع اسم">
                      {row.owner ? (
                        <Link
                          href={`/admin/customers/${row.sellerId}`}
                          className="text-brand-800 hover:underline"
                        >
                          {row.owner}
                        </Link>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className={td} data-label="حالة المتجر">
                      {row.published ? <StatusPill tone="ok">تمكين</StatusPill> : <StatusPill tone="warn">معاق</StatusPill>}
                    </td>
                    <td className={td} data-label="تاريخ الإضافة">{when(row.createdAt)}</td>
                    <td className={td} data-label="عمل">
                      <Link href={`/admin/vendors/${row.storeId}`} className="text-xs text-brand-700 hover:underline">
                        تحرير
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-3 flex items-center gap-2">
            <button type="submit" name="action" value="approve" className={btnPrimary}>
              وافق
            </button>
            <button type="submit" name="action" value="disable" className={btnSecondary}>
              تعطيل
            </button>
          </div>
        </form>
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
