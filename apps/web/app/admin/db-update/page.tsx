import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { adminMigrations, adminState } from "@/lib/api/admin";
import { EmptyState, ErrorNote, PageHeader, StatusPill, tableHead, tableWrap, td, th } from "../ui";

export const metadata: Metadata = { title: "تحديث قاعدة البيانات" };
export const instant = false;

/** تحديث قاعدة البيانات: the old screen's layout over the migrations this database has run. */
export default async function DbUpdatePage() {
  const state = await adminState();
  if (!state) redirect("/admin/login");
  if (state.setupRequired) redirect("/admin/setup");
  if (!state.signedIn) redirect("/admin/login");

  let rows: Awaited<ReturnType<typeof adminMigrations>>["rows"] = [];
  let failed = false;
  try {
    ({ rows } = await adminMigrations());
  } catch (failure) {
    if (failure instanceof ApiError && failure.status === 401) redirect("/admin/login");
    failed = true;
  }

  return (
    <div className="space-y-4">
      <PageHeader title="تحديث قاعدة البيانات" meta={`${rows.length} تحديث`} />

      <p className="rounded-[var(--radius-card)] border border-line bg-white p-4 text-sm text-ink-soft">
        تحديث قاعدة البيانات بيتم مع كل نشر للتطبيق، مش بزر هنا. الجدول ده بيوري التحديثات اللي نزلت على قاعدة
        البيانات فعلاً وحالتها. مفيش زر بيشغّل SQL من المتصفح، لأن ده كان بيسمح بأي تعديل على القاعدة من غير مراجعة.
      </p>

      {failed ? <ErrorNote>تعذّر قراءة تحديثات قاعدة البيانات.</ErrorNote> : null}
      {!failed && rows.length === 0 ? <EmptyState>مفيش تحديثات مسجلة.</EmptyState> : null}

      {rows.length > 0 ? (
        <div className={tableWrap}>
          <table className="w-full text-sm">
            <thead className={tableHead}>
              <tr>
                <th className={th}>التحديث</th>
                <th className={th}>الحالة</th>
                <th className={th}>البداية</th>
                <th className={th}>النهاية</th>
                <th className={th}>الخطوات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map((row) => (
                <tr key={row.name}>
                  <td className={`${td} font-mono text-xs text-ink`} dir="ltr">{row.name}</td>
                  <td className={td}>
                    <StatusPill tone={row.state === "مطبّق" ? "ok" : "warn"}>{row.state}</StatusPill>
                  </td>
                  <td className={`${td} text-xs text-ink-soft`} dir="ltr">{row.startedAt || "—"}</td>
                  <td className={`${td} text-xs text-ink-soft`} dir="ltr">{row.finishedAt ?? "—"}</td>
                  <td className={`${td} tabular-nums`} dir="ltr">{row.steps}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </div>
  );
}
