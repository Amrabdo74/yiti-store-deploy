import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { adminSaveUserGroup, adminState, adminUserGroup } from "@/lib/api/admin";
import { ErrorNote, PageHeader, btnPrimary, btnSecondary } from "../../ui";

export const metadata: Metadata = { title: "صلاحيات المجموعة" };
export const instant = false;

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string; error?: string }> };

/** The old admin's route groups, named the way the old menu names them. */
const MODULE_LABELS: Record<string, string> = {
  catalog: "الأقسام والمنتجات",
  design: "تصميم",
  extension: "الاضافات",
  localisation: "الأوضاع",
  marketing: "التسويق",
  marketplace: "الاضافات",
  report: "التقارير",
  sale: "المبيعات",
  customer: "العملاء",
  setting: "الإعدادات",
  tool: "الأدوات",
  user: "المدراء",
  journal3: "Journal",
};

/**
 * One group's permission tree.
 *
 * The old admin grants two independent flags per route - open it, and change it
 * - so this screen is the route list with a pair of checkboxes against each one,
 * grouped by the module the route belongs to. Nothing is invented: the routes
 * come from the old database's own list.
 */
export default async function AdminUserGroupPage({ params, searchParams }: Props) {
  const state = await adminState();
  if (!state) redirect("/admin/login");
  if (state.setupRequired) redirect("/admin/setup");
  if (!state.signedIn) redirect("/admin/login");

  const { id: rawId } = await params;
  const { saved, error } = await searchParams;
  const groupId = Number(rawId);
  if (!Number.isInteger(groupId) || groupId <= 0) notFound();

  let group: Awaited<ReturnType<typeof adminUserGroup>>;
  try {
    group = await adminUserGroup(groupId);
  } catch (failure) {
    if (failure instanceof ApiError && (failure.status === 401 || failure.status === 404)) notFound();
    throw failure;
  }

  const { ADMIN_ROUTES, routeModule } = await import("@/lib/permission-routes");
  // The tree renders the export plus anything this group already holds, so a
  // grant that exists in the stored JSON always has a row. Without that, saving
  // the group would quietly drop the grants the list was counting.
  const routes = [...new Set([...ADMIN_ROUTES, ...group.access, ...group.modify])];
  const grouped = new Map<string, string[]>();
  for (const route of routes) {
    const module = routeModule(route);
    const list = grouped.get(module) ?? [];
    list.push(route);
    grouped.set(module, list);
  }

  const access = new Set(group.access);
  const modify = new Set(group.modify);

  async function save(formData: FormData) {
    "use server";
    const nextAccess = formData.getAll("access").map(String);
    const nextModify = formData.getAll("modify").map(String);
    try {
      await adminSaveUserGroup(groupId, { access: nextAccess, modify: nextModify });
    } catch (failure) {
      if (failure instanceof ApiError) redirect(`/admin/user-groups/${groupId}?error=1`);
      throw failure;
    }
    redirect(`/admin/user-groups/${groupId}?saved=1`);
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title={group.name}
        meta={`${group.access.length} مسار مسموح · ${group.modify.length} مسار قابل للتعديل · ${group.users} مستخدم`}
        action={
          <Link href="/admin/user-groups" className={btnSecondary}>
            رجوع للمجموعات
          </Link>
        }
      />

      {saved ? <p className="rounded-[var(--radius-card)] border border-ok-100 bg-ok-100 px-3 py-2 text-sm text-ok-700">تم الحفظ.</p> : null}
      {error ? <ErrorNote>تعذّر الحفظ. جرّب تاني.</ErrorNote> : null}

      <form action={save} className="space-y-4">
        <div className="flex items-center gap-2">
          <button type="submit" className={btnPrimary}>حفظ الصلاحيات</button>
          <span className="text-xs text-muted">
            فتح الشاشة وحدها لا يسمح بالتعديل: كل مسار له العلمان مستقلان. المخزّن الآن: {group.stored.access} مسار مسموح
            و{group.stored.modify} مسار قابل للتعديل.
          </span>
        </div>

        {[...grouped.entries()].map(([module, routes]) => (
          <section key={module} className="overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface">
            <header className="flex items-center justify-between bg-canvas px-3 py-2 text-sm font-medium text-ink">
              <span>{MODULE_LABELS[module] ?? module}</span>
              <span className="text-xs text-muted">{routes.length} مسار</span>
            </header>
            <ul className="divide-y divide-line">
              {routes.map((route) => (
                <li key={route} className="flex flex-wrap items-center gap-3 px-3 py-1.5 text-xs">
                  <span className="min-w-0 flex-1 truncate text-ink-soft" dir="ltr">{route}</span>
                  <label className="inline-flex items-center gap-1">
                    <input type="checkbox" name="access" value={route} defaultChecked={access.has(route)} />
                    فتح
                  </label>
                  <label className="inline-flex items-center gap-1">
                    <input type="checkbox" name="modify" value={route} defaultChecked={modify.has(route)} />
                    تعديل
                  </label>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </form>
    </div>
  );
}
