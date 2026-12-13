import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { adminApproveReview, adminDeleteReview, adminReviews, adminState } from "@/lib/api/admin";
import {
  EmptyState,
  ErrorNote,
  Notice,
  PageHeader,
  StatusPill,
  btnSmall,
  btnSmallQuiet,
  tableHead,
  tableWrap,
  td,
  th,
  when,
} from "../ui";

export const metadata: Metadata = { title: "التقييم" };
export const instant = false;

type Props = { searchParams: Promise<{ pending?: string; saved?: string; error?: string }> };

/** One filter of the pair, with its count kept in its own direction-safe span. */
function FilterTab({
  href,
  active,
  count,
  children,
}: {
  href: string;
  active: boolean;
  count: number;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      className={`inline-flex items-center gap-1.5 rounded-[var(--radius-control)] px-3 py-1.5 text-sm transition-colors ${
        active ? "bg-brand-700 text-white" : "text-ink-soft hover:bg-canvas"
      }`}
    >
      {children}
      <span
        dir="ltr"
        className={`rounded-full px-1.5 text-xs ${active ? "bg-white/20 text-white" : "bg-canvas text-muted"}`}
      >
        {count}
      </span>
    </Link>
  );
}

/**
 * Review moderation.
 *
 * A review is written unapproved (the way the old store does it), so this is
 * what puts it on the product page. Approving or deleting changes one review.
 */
export default async function AdminReviewsPage({ searchParams }: Props) {
  const state = await adminState();
  if (!state) redirect("/admin/login");
  if (state.setupRequired) redirect("/admin/setup");
  if (!state.signedIn) redirect("/admin/login");

  const { pending, saved, error } = await searchParams;
  const pendingOnly = pending === "1";

  let rows: Awaited<ReturnType<typeof adminReviews>> = [];
  let all: Awaited<ReturnType<typeof adminReviews>> = [];
  let failed = false;
  try {
    [rows, all] = await Promise.all([adminReviews(pendingOnly), adminReviews(false)]);
  } catch (failure) {
    if (failure instanceof ApiError && failure.status === 401) redirect("/admin/login");
    failed = true;
  }

  async function approve(formData: FormData) {
    "use server";
    const reviewId = Number(formData.get("reviewId") ?? "0");
    if (!Number.isInteger(reviewId) || reviewId <= 0) redirect("/admin/reviews?error=1");
    try {
      await adminApproveReview(reviewId);
    } catch (failure) {
      if (failure instanceof ApiError) redirect("/admin/reviews?error=1");
      throw failure;
    }
    redirect("/admin/reviews?saved=1");
  }

  async function remove(formData: FormData) {
    "use server";
    const reviewId = Number(formData.get("reviewId") ?? "0");
    if (!Number.isInteger(reviewId) || reviewId <= 0) redirect("/admin/reviews?error=1");
    try {
      await adminDeleteReview(reviewId);
    } catch (failure) {
      if (failure instanceof ApiError) redirect("/admin/reviews?error=1");
      throw failure;
    }
    redirect("/admin/reviews?saved=1");
  }

  const waiting = all.filter((row) => !row.status).length;

  return (
    <div className="space-y-4">
      <PageHeader
        title="التقييم"
        meta={failed ? "تعذّر القراءة" : `${rows.length} تقييم`}
        action={
          <div className="flex items-center gap-1 rounded-[var(--radius-control)] border border-line bg-surface p-1">
            <FilterTab href="/admin/reviews" active={!pendingOnly} count={all.length}>
              الكل
            </FilterTab>
            <FilterTab href="/admin/reviews?pending=1" active={pendingOnly} count={waiting}>
              بانتظار الاعتماد
            </FilterTab>
          </div>
        }
      />

      {saved ? <Notice>تم التحديث.</Notice> : null}
      {error ? <ErrorNote>تعذّر تنفيذ الطلب. جرّب تاني.</ErrorNote> : null}
      {failed ? <ErrorNote>تعذّر قراءة التقييمات من الخدمة.</ErrorNote> : null}

      {rows.length === 0 && !failed ? (
        <EmptyState>{pendingOnly ? "مفيش تقييمات بانتظار الاعتماد." : "مفيش تقييمات لسه."}</EmptyState>
      ) : null}

      <div className={tableWrap}>
        <table className="w-full text-sm">
          <thead className={tableHead}>
            <tr>
              <th className={th}>المنتج</th>
              <th className={th}>الكاتب</th>
              <th className={th}>التصنيف</th>
              <th className={th}>الحالة</th>
              <th className={th}>تاريخ الاضافة</th>
              <th className={th}>تحرير</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((row) => {
              const stars = Math.max(1, Math.min(5, row.rating));
              return (
                <tr key={row.id}>
                  <td className={td} data-label="المنتج">
                    <Link
                      href={`/admin/products/${row.productId}`}
                      className="text-brand-700 hover:underline"
                      dir="auto"
                    >
                      {row.productName || `منتج #${row.productId}`}
                    </Link>
                  </td>
                  <td className={`${td} text-ink`} dir="auto" data-label="الكاتب">
                    {row.author || "بدون اسم"}
                  </td>
                  <td className={td} data-label="التصنيف">
                    <span className="whitespace-nowrap text-sm text-warn-700" aria-label={`${stars} من 5`}>
                      {"★".repeat(stars)}
                      <span className="text-line-strong">{"★".repeat(5 - stars)}</span>
                    </span>
                  </td>
                  <td className={td} data-label="الحالة">
                    <StatusPill tone={row.status ? "ok" : "warn"}>
                      {row.status ? "معتمد" : "بانتظار الاعتماد"}
                    </StatusPill>
                  </td>
                  <td className={`${td} whitespace-nowrap text-xs text-ink-soft`} dir="ltr" data-label="تاريخ الاضافة">
                    {when(row.dateAdded)}
                  </td>
                  <td className={td} data-label="تحرير">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link href={`/admin/reviews/${row.id}`} className="text-brand-700 hover:underline">
                        تحرير
                      </Link>
                      {!row.status ? (
                        <form action={approve}>
                          <input type="hidden" name="reviewId" value={row.id} />
                          <button type="submit" className={btnSmall}>
                            اعتماد
                          </button>
                        </form>
                      ) : null}
                      <form action={remove}>
                        <input type="hidden" name="reviewId" value={row.id} />
                        <button type="submit" className={btnSmallQuiet}>
                          حذف
                        </button>
                      </form>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
