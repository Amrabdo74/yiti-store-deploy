import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { sellerDeleteDownloadRequest, sellerDownloadsRequest } from "@/lib/api/vendor";
import { getVendorProfile, vendorToken } from "@/lib/vendor-session";
import { EmptyState, Notice, PageHeader, btnPrimary, btnSmallQuiet, tableHead, tableWrap, td, th } from "../../admin/ui";

export const metadata: Metadata = { title: "إدارة التنزيلات" };
export const instant = false;

/** The downloadable files this shop owns. */
export default async function SellerDownloadsPage({ searchParams }: { searchParams: Promise<{ added?: string; updated?: string; error?: string }> }) {
  const params = await searchParams;
  const profile = await getVendorProfile();
  if (!profile) redirect("/seller/login");
  const token = await vendorToken();
  if (!token) redirect("/seller/login");

  let items: Awaited<ReturnType<typeof sellerDownloadsRequest>>["items"] = [];
  try {
    items = (await sellerDownloadsRequest(token)).items;
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) redirect("/seller/login");
    throw error;
  }

  async function remove(downloadId: number) {
    "use server";
    const current = await vendorToken();
    if (!current) redirect("/seller/login");
    try {
      await sellerDeleteDownloadRequest(current, downloadId);
    } catch (failure) {
      const message = failure instanceof ApiError ? failure.message : "تعذّر حذف الملف.";
      redirect(`/seller/downloads?error=${encodeURIComponent(message)}`);
    }
    redirect("/seller/downloads");
  }

  return (
    <>
      <PageHeader
        title="إدارة التنزيلات"
        meta={`${items.length} ملف على متجرك.`}
        action={
          <Link href="/seller/downloads/add" className={btnPrimary}>
            إضافة
          </Link>
        }
      />
      {params.added ? <Notice>تم حفظ الملف على متجرك.</Notice> : null}
      {params.updated ? <Notice>تم تعديل الملف.</Notice> : null}
      {params.error ? <Notice>{params.error}</Notice> : null}
      {items.length === 0 ? (
        <EmptyState>مفيش ملفات لسه.</EmptyState>
      ) : (
        <div className={tableWrap}>
          <table className="w-full text-sm">
            <thead className={tableHead}>
              <tr>
                <th className={th}>اسم التنزيل</th>
                <th className={th}>تم إضافة التاريخ</th>
                <th className={th}>إجراء</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {items.map((row) => (
                <tr key={row.id}>
                  <td className={td} data-label="اسم التنزيل">{row.name}</td>
                  <td className={`${td} tabular-nums`} data-label="تم إضافة التاريخ" dir="ltr">
                    {row.dateAdded ? row.dateAdded.slice(0, 10) : "—"}
                  </td>
                  <td className={td} data-label="إجراء">
                    <div className="flex items-center gap-3">
                      <span className="text-xs text-muted" dir="ltr">{row.extra || `#${row.id}`}</span>
                      <Link href={`/seller/downloads/${row.id}/edit`} className={btnSmallQuiet}>
                        تحرير
                      </Link>
                      <form action={remove.bind(null, row.id)}>
                        <button type="submit" className={btnSmallQuiet}>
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
    </>
  );
}
