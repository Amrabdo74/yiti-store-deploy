import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { adminState, adminWaclientHistory } from "@/lib/api/admin";
import { EmptyState, ErrorNote, PageHeader, StatusPill, tableHead, tableWrap, td, th, when } from "../ui";

export const metadata: Metadata = { title: "الرسائل المرسلة" };
export const instant = false;

/** The WhatsApp messages the store sent, newest first. */
export default async function WaclientHistoryPage() {
  const state = await adminState();
  if (!state) redirect("/admin/login");
  if (state.setupRequired) redirect("/admin/setup");
  if (!state.signedIn) redirect("/admin/login");

  let rows: Awaited<ReturnType<typeof adminWaclientHistory>>["rows"] = [];
  let failed = false;
  try {
    ({ rows } = await adminWaclientHistory());
  } catch (failure) {
    if (failure instanceof ApiError && failure.status === 401) redirect("/admin/login");
    failed = true;
  }

  return (
    <div className="space-y-4">
      <PageHeader title="الرسائل المرسلة" meta={`${rows.length} رسالة`} />

      {failed ? <ErrorNote>تعذّر قراءة الرسائل المرسلة.</ErrorNote> : null}
      {rows.length === 0 && !failed ? <EmptyState>مفيش رسائل مرسلة.</EmptyState> : null}

      {rows.length > 0 ? (
        <div className={tableWrap}>
          <table className="w-full text-sm">
            <thead className={tableHead}>
              <tr>
                <th className={th}>#</th>
                <th className={th}>الرقم</th>
                <th className={th}>الرسالة</th>
                <th className={th}>حالة الإرسال</th>
                <th className={th}>الحالة</th>
                <th className={th}>التاريخ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map((row) => (
                <tr key={row.id}>
                  <td className={`${td} text-muted`} dir="ltr" data-label="#">{row.id}</td>
                  <td className={`${td} text-ink-soft`} dir="ltr" data-label="الرقم">{row.phone || "—"}</td>
                  <td className={`${td} text-ink`} dir="auto" data-label="الرسالة">{row.message || "—"}</td>
                  <td className={`${td} text-ink-soft`} dir="ltr" data-label="حالة الإرسال">{row.sendState || "—"}</td>
                  <td className={td} data-label="الحالة">
                    <StatusPill tone={row.state === "sent" || row.state === "success" ? "ok" : "neutral"}>
                      {row.state || "—"}
                    </StatusPill>
                  </td>
                  <td className={`${td} whitespace-nowrap text-xs text-ink-soft`} dir="ltr" data-label="التاريخ">
                    {when(row.dateAdded)}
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
