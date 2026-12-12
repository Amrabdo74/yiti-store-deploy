import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { Suspense } from "react";
import { adminGroupPermissions, adminSetGroupPermission, adminState } from "@/lib/api/admin";
import { ApiError } from "@/lib/api/client";
import { ErrorNote, Notice, PageHeader, StatusPill, tableHead, tableWrap, td, th } from "../ui";

export const instant = false;

export const metadata: Metadata = { title: "طرق الدفع والشحن للمجموعات" };

const BACK = "/admin/group-permissions";

/**
 * Which customer group may use which payment or shipping method.
 *
 * The old store keeps the allowed groups with the method itself, one setting per
 * method, so the boxes here write that one setting and nothing else. A method
 * with no such setting is shown as not set and stays read-only: inventing the row
 * would change the method everywhere, not only for this group.
 */
export default async function GroupPermissionsPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const state = await adminState();
  if (!state) redirect("/admin/login");
  if (!state.signedIn) redirect("/admin/login");
  const { ok, error } = await searchParams;

  async function save(formData: FormData) {
    "use server";
    const code = String(formData.get("code") ?? "").trim();
    const groupIds = formData
      .getAll("groupIds")
      .map((value) => Number(value))
      .filter((value) => Number.isInteger(value) && value > 0);
    if (code === "") return;
    try {
      await adminSetGroupPermission(code, groupIds);
    } catch (failure) {
      if (failure instanceof ApiError) redirect(`${BACK}?error=${encodeURIComponent(failure.message)}`);
      throw failure;
    }
    revalidatePath(BACK);
    redirect(`${BACK}?ok=1`);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="صلاحيات المجموعات"
        meta="كل طريقة دفع أو شحن، والمجموعات اللي مسموح لها تستخدمها. اللي من غير علامة مش هتظهر للمجموعة."
      />
      {error ? <ErrorNote>{error}</ErrorNote> : null}
      {ok ? <Notice>تم الحفظ.</Notice> : null}

      <Suspense fallback={<div className="h-64 animate-pulse rounded-[var(--radius-card)] border border-line bg-surface" />}>
        <Rows save={save} />
      </Suspense>
    </div>
  );
}

async function Rows({ save }: { save: (formData: FormData) => Promise<void> }) {
  let data;
  try {
    data = await adminGroupPermissions();
  } catch (failure) {
    if (failure instanceof ApiError) return <ErrorNote>{failure.message}</ErrorNote>;
    throw failure;
  }

  if (data.rows.length === 0) {
    return (
      <div className="rounded-[var(--radius-card)] border border-line bg-surface p-6 text-sm text-muted">
        مفيش طرق دفع أو شحن مسجلة في المتجر.
      </div>
    );
  }

  return (
    <div className={tableWrap}>
      <table className="w-full text-sm">
        <thead className={tableHead}>
          <tr>
            <th className={th}>الطريقة</th>
            <th className={th}>المجموعات المسموح لها</th>
          </tr>
        </thead>
        <tbody>
          {data.rows.map((row) => (
            <tr key={row.code}>
              <td className={td} data-label="الطريقة">
                <p className="font-medium text-ink">{row.name}</p>
                <p className="text-xs text-muted" dir="ltr">
                  {row.code}
                </p>
                {row.editable ? null : <StatusPill tone="warn">مش متسجل للمتجر</StatusPill>}
              </td>
              <td className={td} data-label="المجموعات المسموح لها">
                <form action={save} className="flex flex-wrap items-center justify-center gap-3">
                  <input type="hidden" name="code" value={row.code} />
                  {data.groups.map((group) => (
                    <label key={group.id} className="flex items-center gap-1.5 text-xs text-ink-soft">
                      <input
                        type="checkbox"
                        name="groupIds"
                        value={group.id}
                        defaultChecked={row.groups.includes(group.id)}
                        disabled={!row.editable}
                        className="h-4 w-4"
                      />
                      <span className="lg:hidden">{group.name}</span>
                    </label>
                  ))}
                  {row.editable ? (
                    <button type="submit" className="text-xs text-brand-700 hover:underline">
                      حفظ
                    </button>
                  ) : null}
                </form>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
