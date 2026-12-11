import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { adminInformationPages, adminState } from "@/lib/api/admin";
import { EmptyState, PageHeader, StatusPill } from "../ui";

export const metadata: Metadata = { title: "صفحات المتجر" };
export const instant = false;

/** The information pages: what the store says about itself, and who edits it. */
export default async function PagesPage() {
  const state = await adminState();
  if (!state) redirect("/admin/login");
  if (state.setupRequired) redirect("/admin/setup");
  if (!state.signedIn) redirect("/admin/login");

  let rows: Awaited<ReturnType<typeof adminInformationPages>> = [];
  let failed = false;
  try {
    rows = await adminInformationPages();
  } catch (failure) {
    if (failure instanceof ApiError && failure.status === 401) redirect("/admin/login");
    failed = true;
  }

  return (
    <div className="space-y-4">
      <PageHeader title="صفحات المتجر" meta={`${rows.length} صفحة — النص بيظهر في المتجر فورًا بعد الحفظ`} />

      {failed ? (
        <p className="text-sm text-accent-600">تعذّر تحميل الصفحات.</p>
      ) : rows.length === 0 ? (
        <EmptyState>مفيش صفحات معلومات في المتجر.</EmptyState>
      ) : (
        <section className="overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface">
          <ul className="divide-y divide-line">
            {rows.map((row) => {
              const arabic = row.languages.find((language) => language.code === "ar") ?? row.languages[0];
              const english = row.languages.find((language) => language.code.toLowerCase().startsWith("en"));
              return (
                <li key={row.id} className="flex flex-wrap items-center gap-3 px-3.5 py-2.5">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-ink">
                      {arabic?.title || `صفحة ${row.id}`}
                    </span>
                    <span className="block truncate text-xs text-muted" dir="ltr">
                      #{row.id} · {english?.title || "no English title"} · {arabic?.description.length ?? 0} حرف
                    </span>
                  </span>
                  <StatusPill tone={row.status ? "ok" : "neutral"}>{row.status ? "ظاهرة" : "مخفية"}</StatusPill>
                  <Link
                    href={`/admin/pages/${row.id}`}
                    className="rounded-full border border-line px-2.5 py-1 text-xs text-ink-soft hover:border-brand-300 hover:text-brand-800"
                  >
                    تعديل
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
