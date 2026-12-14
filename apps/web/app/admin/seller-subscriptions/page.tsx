import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { adminSellerSubscriptions, adminState } from "@/lib/api/admin";
import { EmptyState, ErrorNote, PageHeader, tableHead, tableWrap, td, th } from "../ui";

export const metadata: Metadata = { title: "اشتراكات البائع" };
export const instant = false;

/** The plan state each seller's subscription is in. */
export default async function SellerSubscriptionsPage() {
  const state = await adminState();
  if (!state) redirect("/admin/login");
  if (state.setupRequired) redirect("/admin/setup");
  if (!state.signedIn) redirect("/admin/login");

  let rows: Awaited<ReturnType<typeof adminSellerSubscriptions>>["rows"] = [];
  let failed = false;
  try {
    ({ rows } = await adminSellerSubscriptions());
  } catch (failure) {
    if (failure instanceof ApiError && failure.status === 401) redirect("/admin/login");
    failed = true;
  }

  return (
    <div className="space-y-4">
      <PageHeader title="اشتراكات البائع" meta={`${rows.length} اشتراك`} />

      {failed ? <ErrorNote>تعذّر قراءة اشتراكات البائعين.</ErrorNote> : null}
      {rows.length === 0 && !failed ? <EmptyState>مفيش اشتراكات.</EmptyState> : null}

      {rows.length > 0 ? (
        <div className={tableWrap}>
          <table className="w-full text-sm">
            <thead className={tableHead}>
              <tr>
                <th className={th}>اسم البائع</th>
                <th className={th}>وضع</th>
                <th className={th}>لا من الخطط النشطة</th>
                <th className={th}>عمل</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map((row) => (
                <tr key={row.id}>
                  <td className={`${td} text-ink`} dir="auto" data-label="اسم البائع">{row.seller || "—"}</td>
                  <td className={`${td} text-ink-soft`} data-label="وضع">{row.state || "—"}</td>
                  <td className={`${td} text-ink-soft`} dir="ltr" data-label="لا من الخطط النشطة">{row.activePlans}</td>
                  <td className={td} data-label="عمل">
                    <span className="text-xs text-muted">—</span>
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
