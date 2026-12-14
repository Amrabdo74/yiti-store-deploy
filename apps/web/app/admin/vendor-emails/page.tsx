import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { adminState, adminVendorEmails } from "@/lib/api/admin";
import { EmptyState, PageHeader, tableHead, tableWrap, td, th } from "../ui";

export const metadata: Metadata = { title: "بريد البائع" };
export const instant = false;

/** بريد البائع: the old four columns — the template, who it goes to, its subject, and its action. */
export default async function AdminVendorEmailsPage() {
  const state = await adminState();
  if (!state) redirect("/admin/login");
  if (state.setupRequired) redirect("/admin/setup");
  if (!state.signedIn) redirect("/admin/login");

  let items: Awaited<ReturnType<typeof adminVendorEmails>>["items"] = [];
  let failed = false;
  try {
    items = (await adminVendorEmails()).items;
  } catch (failure) {
    if (failure instanceof ApiError && failure.status === 401) redirect("/admin/login");
    failed = true;
  }

  return (
    <div className="space-y-4">
      <PageHeader title="بريد البائع" meta={`${items.length} قالب`} />

      {failed ? (
        <EmptyState>تعذّر قراءة القوالب الآن. جرّب تحديث الصفحة.</EmptyState>
      ) : items.length === 0 ? (
        <EmptyState>مفيش قوالب بريد لسه.</EmptyState>
      ) : (
        <div className={tableWrap}>
          <table className="w-full text-sm">
            <thead className={tableHead}>
              <tr>
                <th className={th}>نموذج الرسالة</th>
                <th className={th}>رسالة موجهة الى</th>
                <th className={th}>الموضوع</th>
                <th className={th}>إجراء</th>
              </tr>
            </thead>
            <tbody>
              {items.map((row) => (
                <tr key={row.id}>
                  <td className={td}>{row.title || row.code}</td>
                  <td className={td} dir="ltr">{row.code || "—"}</td>
                  <td className={td}>{row.subject || "—"}</td>
                  <td className={td}>
                    {/* The old list's إجراء opens the template editor; that form is still to build. */}
                    <span className="text-xs text-muted" dir="ltr">#{row.id}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
