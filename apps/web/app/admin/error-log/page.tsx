import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { adminErrorLog, adminState } from "@/lib/api/admin";
import { EmptyState, ErrorNote, PageHeader } from "../ui";

export const metadata: Metadata = { title: "تقرير الأخطاء" };
export const instant = false;

/**
 * The error report, as the old admin prints it: the newest failures first.
 *
 * Each line is the API's own sanitized record: what failed, where, and the
 * diagnostic line of the message. Never a row of customer data, because the
 * logger refuses to write one.
 */
export default async function ErrorLogPage() {
  const state = await adminState();
  if (!state) redirect("/admin/login");
  if (state.setupRequired) redirect("/admin/setup");
  if (!state.signedIn) redirect("/admin/login");

  let data: Awaited<ReturnType<typeof adminErrorLog>> | null = null;
  let failed = false;
  try {
    data = await adminErrorLog();
  } catch (failure) {
    if (failure instanceof ApiError && failure.status === 401) redirect("/admin/login");
    failed = true;
  }

  const lines = data?.lines ?? [];

  return (
    <div className="space-y-4">
      <PageHeader title="تقرير الأخطاء" meta={data ? `${lines.length} سطر — الأحدث الأول` : "تعذّر القراءة"} />

      {failed ? <ErrorNote>تعذّر قراءة تقرير الأخطاء.</ErrorNote> : null}

      {!failed && lines.length === 0 ? (
        <EmptyState>{data?.missing ? "مفيش ملف أخطاء لسه: أول خطأ بيكتب هنا." : "مفيش أخطاء مسجّلة."}</EmptyState>
      ) : null}

      {lines.length > 0 ? (
        <div className="overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface">
          <ol className="divide-y divide-line">
            {lines.map((line, index) => (
              <li key={`${line.at}-${index}`} className="flex flex-wrap items-baseline gap-x-3 gap-y-1 px-3.5 py-2">
                <span className="text-xs text-muted" dir="ltr">
                  {line.at ? line.at.slice(0, 19).replace("T", " ") : "—"}
                </span>
                <span className="min-w-0 flex-1 text-xs text-ink-soft" dir="ltr">
                  {line.text}
                </span>
              </li>
            ))}
          </ol>
        </div>
      ) : null}
    </div>
  );
}
