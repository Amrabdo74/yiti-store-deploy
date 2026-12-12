import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { Suspense } from "react";
import { adminDeleteSubscriber, adminNewsletter, adminState } from "@/lib/api/admin";
import { ApiError } from "@/lib/api/client";
import { EmptyState, ErrorNote, Notice, PageHeader, tableHead, tableWrap, td, th } from "../ui";
import { ConfirmButton } from "../users/confirm-button";

export const instant = false;

export const metadata: Metadata = { title: "النشرة البريدية" };

/**
 * The newsletter list.
 *
 * The addresses come from `oc_journal3_newsletter`, the table the old store's
 * own sign-up form wrote to, so the list carries over. Sending a campaign is a
 * separate step that mails real customers, so it is not wired to this page
 * without the store owner's go-ahead.
 */
export default async function NewsletterPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const state = await adminState();
  if (!state) redirect("/admin/login");
  if (!state.signedIn) redirect("/admin/login");
  const { ok, error } = await searchParams;

  async function remove(formData: FormData) {
    "use server";
    const id = Number(formData.get("id"));
    if (!Number.isInteger(id)) return;
    try {
      await adminDeleteSubscriber(id);
    } catch (failure) {
      if (failure instanceof ApiError) redirect(`/admin/newsletter?error=${encodeURIComponent(failure.message)}`);
      throw failure;
    }
    revalidatePath("/admin/newsletter");
    redirect("/admin/newsletter?ok=1");
  }

  return (
    <div className="space-y-4">
      <PageHeader title="النشرة البريدية" meta="كل اللي اشترك في النشرة من المتجر." />
      {error ? <ErrorNote>{error}</ErrorNote> : null}
      {ok ? <Notice>تم الحفظ.</Notice> : null}
      <p className="rounded-[var(--radius-card)] border border-line bg-canvas px-4 py-3 text-xs text-ink-soft">
        إرسال حملة بيوصل لبريد عملاء حقيقيين، فمحتاج موافقة صريحة قبل ما يتوصّل بالداشبورد.
      </p>

      <Suspense fallback={<div className="h-64 animate-pulse rounded-[var(--radius-card)] border border-line bg-surface" />}>
        <Rows remove={remove} />
      </Suspense>
    </div>
  );
}

async function Rows({ remove }: { remove: (formData: FormData) => Promise<void> }) {
  let rows;
  try {
    ({ rows } = await adminNewsletter());
  } catch (failure) {
    if (failure instanceof ApiError) return <ErrorNote>{failure.message}</ErrorNote>;
    throw failure;
  }

  if (rows.length === 0) return <EmptyState>مفيش مشتركين في النشرة لسه.</EmptyState>;

  return (
    <div className={tableWrap}>
      <table className="w-full text-sm">
        <thead className={tableHead}>
          <tr>
            <th className={th}>#</th>
            <th className={th}>البريد</th>
            <th className={th}>الاسم</th>
            <th className={th}>IP</th>
            <th className={th}> </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id}>
              <td className={`${td} text-muted`} data-label="#">{row.id}</td>
              <td className={`${td} font-medium text-ink`} dir="ltr" data-label="البريد">
                {row.email || "—"}
              </td>
              <td className={`${td} text-ink-soft`} data-label="الاسم">{row.name || "—"}</td>
              <td className={`${td} text-xs text-muted`} dir="ltr" data-label="IP">
                {row.ip || "—"}
              </td>
              <td className={td}>
                <form action={remove}>
                  <input type="hidden" name="id" value={row.id} />
                  <ConfirmButton label="حذف" message={`حذف ${row.email} من النشرة؟`} />
                </form>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
