import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { adminApproveReview, adminDeleteReview, adminReviews, adminState } from "@/lib/api/admin";

export const metadata: Metadata = { title: "التقييمات" };
export const instant = false;

type Props = { searchParams: Promise<{ pending?: string; saved?: string }> };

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

  const { pending, saved } = await searchParams;
  const pendingOnly = pending === "1";

  let rows: Awaited<ReturnType<typeof adminReviews>> = [];
  let failed = false;
  try {
    rows = await adminReviews(pendingOnly);
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) redirect("/admin/login");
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

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-ink">التقييمات</h1>
          <p className="mt-1 text-sm text-muted">
            {failed ? "تعذّر قراءة التقييمات" : `${rows.length} تقييم ${pendingOnly ? "بانتظار الاعتماد" : ""}`}
          </p>
        </div>
        <div className="flex items-center gap-2 text-sm">
          <Link
            href="/admin/reviews"
            className={`rounded-[var(--radius-card)] border px-3 py-2 ${pendingOnly ? "border-line bg-surface" : "border-brand-100 bg-brand-50 text-brand-800"}`}
          >
            الكل
          </Link>
          <Link
            href="/admin/reviews?pending=1"
            className={`rounded-[var(--radius-card)] border px-3 py-2 ${pendingOnly ? "border-brand-100 bg-brand-50 text-brand-800" : "border-line bg-surface"}`}
          >
            بانتظار الاعتماد
          </Link>
        </div>
      </div>

      {saved ? (
        <p className="rounded-[var(--radius-card)] border border-line bg-surface px-3 py-2 text-sm text-ink-soft">
          تم التحديث.
        </p>
      ) : null}

      {rows.length === 0 && !failed ? (
        <p className="rounded-[var(--radius-card)] border border-line bg-surface px-3 py-6 text-center text-sm text-muted">
          مفيش تقييمات {pendingOnly ? "بانتظار الاعتماد" : "لسه"}.
        </p>
      ) : null}

      <ul className="space-y-3">
        {rows.map((row) => (
          <li key={row.id} className="rounded-[var(--radius-card)] border border-line bg-surface p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <span className="font-medium text-ink" dir="auto">{row.author}</span>
                  <span className="text-accent-600">{"★".repeat(Math.max(1, Math.min(5, row.rating)))}</span>
                  <span className={row.status ? "text-xs text-brand-700" : "text-xs text-muted"}>
                    {row.status ? "معتمد" : "بانتظار الاعتماد"}
                  </span>
                </div>
                <span className="mt-0.5 block max-w-[520px] truncate text-xs text-muted">
                  {row.productName || `#${row.productId}`}
                </span>
              </div>
              <div className="flex items-center gap-2">
                {!row.status ? (
                  <form action={approve}>
                    <input type="hidden" name="reviewId" value={row.id} />
                    <button type="submit" className="rounded-[var(--radius-card)] bg-brand-700 px-3 py-2 text-sm font-medium text-white hover:bg-brand-800">
                      اعتماد
                    </button>
                  </form>
                ) : null}
                <form action={remove}>
                  <input type="hidden" name="reviewId" value={row.id} />
                  <button type="submit" className="rounded-[var(--radius-card)] border border-accent-100 bg-accent-100/40 px-3 py-2 text-sm text-accent-600 hover:bg-accent-100">
                    حذف
                  </button>
                </form>
              </div>
            </div>
            <p className="mt-2 text-sm leading-6 text-ink-soft" dir="auto">{row.text}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
