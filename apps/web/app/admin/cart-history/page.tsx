import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { adminCartHistory, adminState } from "@/lib/api/admin";
import { EmptyState, ErrorNote, PageHeader, tableHead, tableWrap, td, th } from "../ui";

export const metadata: Metadata = { title: "السلات المتروكة" };
export const instant = false;

/**
 * Carts a customer left behind, one row per customer.
 *
 * The old admin shows who it was, how to reach them and what is in the cart;
 * that is what a follow-up message needs, so nothing else is listed.
 */
export default async function CartHistoryPage() {
  const state = await adminState();
  if (!state) redirect("/admin/login");
  if (state.setupRequired) redirect("/admin/setup");
  if (!state.signedIn) redirect("/admin/login");

  let rows: Awaited<ReturnType<typeof adminCartHistory>>["rows"] = [];
  let failed = false;
  try {
    ({ rows } = await adminCartHistory());
  } catch (failure) {
    if (failure instanceof ApiError && failure.status === 401) redirect("/admin/login");
    failed = true;
  }

  return (
    <div className="space-y-4">
      <PageHeader title="السلات المتروكة" meta={`${rows.length} سلة`} />

      {failed ? <ErrorNote>تعذّر قراءة السلات المتروكة.</ErrorNote> : null}
      {rows.length === 0 && !failed ? <EmptyState>مفيش سلات متروكة.</EmptyState> : null}

      {rows.length > 0 ? (
        <div className={tableWrap}>
          <table className="w-full text-sm">
            <thead className={tableHead}>
              <tr>
                <th className={th}>العميل</th>
                <th className={th}>البريد الالكتروني</th>
                <th className={th}>رقم الهاتف</th>
                <th className={th}>المنتجات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map((row) => (
                <tr key={row.customerId}>
                  <td className={`${td} text-ink`} data-label="العميل">
                    <Link href={`/admin/customers/${row.customerId}`} className="text-brand-700 hover:underline">
                      {row.customer || "—"}
                    </Link>
                  </td>
                  <td className={`${td} text-ink-soft`} dir="ltr" data-label="البريد الالكتروني">{row.email || "—"}</td>
                  <td className={`${td} text-ink-soft`} dir="ltr" data-label="رقم الهاتف">{row.phone || "—"}</td>
                  <td className={`${td} text-ink-soft`} dir="auto" data-label="المنتجات">{row.products}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </div>
  );
}
