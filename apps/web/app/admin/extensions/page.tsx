import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { adminExtensions, adminState } from "@/lib/api/admin";
import { EmptyState, ErrorNote, PageHeader, StatusPill } from "../ui";

export const metadata: Metadata = { title: "الاضافات" };
export const instant = false;

/**
 * The extensions the store has, grouped by type, as the old «الاضافات» screen.
 *
 * The list is read from the store's own extension table and each extension's
 * status setting. It is read-only here on purpose: an extension is switched on
 * from its own settings screen, where its configuration lives.
 */
export default async function ExtensionsPage() {
  const state = await adminState();
  if (!state) redirect("/admin/login");
  if (state.setupRequired) redirect("/admin/setup");
  if (!state.signedIn) redirect("/admin/login");

  let groups: Awaited<ReturnType<typeof adminExtensions>>["groups"] = [];
  let failed = false;
  try {
    ({ groups } = await adminExtensions());
  } catch (failure) {
    if (failure instanceof ApiError && failure.status === 401) redirect("/admin/login");
    failed = true;
  }

  const total = groups.reduce((sum, group) => sum + group.items.length, 0);

  return (
    <div className="space-y-4">
      <PageHeader title="الاضافات" meta={`${total} إضافة`} />

      {failed ? <ErrorNote>تعذّر قراءة الاضافات.</ErrorNote> : null}
      {groups.length === 0 && !failed ? <EmptyState>مفيش إضافات مثبتة.</EmptyState> : null}

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {groups.map((group) => (
          <section key={group.type} className="rounded-[var(--radius-card)] border border-line bg-surface">
            <header className="flex items-center justify-between gap-2 border-b border-line bg-canvas px-3.5 py-2.5">
              <h2 className="text-sm font-semibold text-ink">{group.label}</h2>
              <span className="text-xs text-muted">{group.items.length}</span>
            </header>
            <ul className="divide-y divide-line">
              {group.items.map((item) => (
                <li key={`${group.type}-${item.code}`} className="flex items-center justify-between gap-2 px-3.5 py-2">
                  <span className="text-xs text-ink-soft" dir="ltr">
                    {item.code}
                  </span>
                  <StatusPill tone={item.enabled ? "ok" : "neutral"}>{item.enabled ? "مفعّل" : "موقوف"}</StatusPill>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
