import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { adminState, adminUserGroups } from "@/lib/api/admin";
import { ErrorNote, PageHeader, tableHead, tableWrap, td, th, trHover } from "../ui";

export const metadata: Metadata = { title: "مجموعات المدراء" };
export const instant = false;

/**
 * The admin's own groups.
 *
 * This is not the customer-group screen: these groups decide which dashboard
 * screens an admin may open and which they may change, route by route, the way
 * the old store does it.
 */
export default async function AdminUserGroupsPage() {
  const state = await adminState();
  if (!state) redirect("/admin/login");
  if (state.setupRequired) redirect("/admin/setup");
  if (!state.signedIn) redirect("/admin/login");

  let groups: Awaited<ReturnType<typeof adminUserGroups>> = [];
  let failed = false;
  try {
    groups = await adminUserGroups();
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) redirect("/admin/login");
    failed = true;
  }

  return (
    <div className="space-y-4">
      <PageHeader title="مجموعات المدراء" meta={failed ? "تعذّر القراءة" : `${groups.length} مجموعة`} />

      {failed ? <ErrorNote>تعذّر قراءة مجموعات المدراء.</ErrorNote> : null}

      <div className={tableWrap}>
        <table className="w-full">
          <thead className={tableHead}>
            <tr>
              <th className={th}>اسم المجموعة</th>
              <th className={th}>المستخدمون</th>
              <th className={th}>مسارات مسموحة</th>
              <th className={th}>مسارات قابلة للتعديل</th>
              <th className={th}>تحرير</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {groups.map((group) => (
              <tr key={group.id} className={trHover}>
                <td className={`${td} text-ink`} data-label="اسم المجموعة">{group.name}</td>
                <td className={`${td} text-xs text-ink-soft`} data-label="المستخدمون">{group.users}</td>
                <td className={`${td} text-xs text-ink-soft`} dir="ltr" data-label="مسارات مسموحة">{group.access.length}</td>
                <td className={`${td} text-xs text-ink-soft`} dir="ltr" data-label="مسارات قابلة للتعديل">{group.modify.length}</td>
                <td className={td} data-label="تحرير">
                  <Link href={`/admin/user-groups/${group.id}`} className="text-brand-700 hover:underline">
                    تحرير
                  </Link>
                </td>
              </tr>
            ))}
            {groups.length === 0 && !failed ? (
              <tr>
                <td className="px-3 py-6 text-center text-sm text-muted" colSpan={5}>مفيش مجموعات لسه.</td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}
