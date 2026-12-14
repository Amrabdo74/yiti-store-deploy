import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { adminSellerEnquiries, adminState } from "@/lib/api/admin";
import { EmptyState, ErrorNote, PageHeader, btnPrimary, btnSmall, dateBidi, dateCell, decodeEntities, tableHead, tableWrap, td, th, when } from "../ui";

export const metadata: Metadata = { title: "رسائل البائع" };
export const instant = false;

/**
 * رسائل البائع, as the old admin list shows it: one row per seller — store, seller, address, that
 * seller's latest message with its date, and an eye that opens the whole thread.
 *
 * The old query inner-joins oc_purpletree_vendor_stores and keeps only store_status = 1, so a seller
 * with no live store never appears here even when they have messages. The message column is clamped
 * to three lines because a carried-over message can run long; the thread page shows all of it.
 */
export default async function SellerEnquiriesPage() {
  const state = await adminState();
  if (!state) redirect("/admin/login");
  if (state.setupRequired) redirect("/admin/setup");
  if (!state.signedIn) redirect("/admin/login");

  let rows: Awaited<ReturnType<typeof adminSellerEnquiries>>["rows"] = [];
  let failed = false;
  try {
    ({ rows } = await adminSellerEnquiries());
  } catch (failure) {
    if (failure instanceof ApiError && failure.status === 401) redirect("/admin/login");
    failed = true;
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="رسائل البائع"
        meta={`${rows.length} بائع`}
        action={
          <Link href="/admin/seller-enquiries/message-all" className={btnPrimary}>
            إرسال رسالة إلى كل البائع
          </Link>
        }
      />

      {failed ? <ErrorNote>تعذّر قراءة رسائل البائع.</ErrorNote> : null}
      {rows.length === 0 && !failed ? <EmptyState>مفيش رسائل.</EmptyState> : null}

      {rows.length > 0 ? (
        <div className={tableWrap}>
          <table className="w-full text-sm">
            <thead className={tableHead}>
              <tr>
                <th className={th}>اسم البائع</th>
                <th className={th}>المتجر</th>
                <th className={th}>بريد البائع</th>
                <th className={th}>رسالة</th>
                <th className={th}>تاريخ الإضافة</th>
                <th className={th}>الإجراء</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map((row) => (
                <tr key={row.sellerId}>
                  <td className={`${td} text-ink`} dir="auto" data-label="اسم البائع">
                    {row.seller || "—"}
                  </td>
                  <td className={`${td} text-ink-soft`} dir="auto" data-label="المتجر">
                    {row.store || "—"}
                  </td>
                  <td className={`${td} text-ink-soft`} dir="ltr" data-label="بريد البائع">
                    {row.email || "—"}
                  </td>
                  <td className={`${td} h-auto py-2 text-ink-soft`} dir="auto" data-label="رسالة">
                    <span className="line-clamp-3 whitespace-pre-wrap break-words leading-6">
                      {decodeEntities(row.message)}
                    </span>
                  </td>
                  <td className={`${td} whitespace-nowrap text-xs text-ink-soft`} dir="ltr" data-label="تاريخ الإضافة">
                    <span className={dateCell} dir="ltr" style={dateBidi}>
                      {when(row.dateAdded)}
                    </span>
                  </td>
                  <td className={td} data-label="الإجراء">
                    <Link
                      href={`/admin/seller-enquiries/${row.sellerId}`}
                      className={btnSmall}
                      title="عرض الرسائل"
                      aria-label={`عرض رسائل ${row.seller || row.store}`}
                    >
                      عرض
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </div>
  );
}
