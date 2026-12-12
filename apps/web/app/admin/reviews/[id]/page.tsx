import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { adminReview, adminState, adminUpdateReview } from "@/lib/api/admin";
import { ErrorNote, PageHeader, btnPrimary, btnSecondary, fieldLabel, input, when } from "../../ui";

export const metadata: Metadata = { title: "تعديل تقييم" };
export const instant = false;

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> };

/**
 * The review editor.
 *
 * The old admin lets a reviewer's words, name, stars and shown/hidden state be
 * corrected rather than only approved or deleted, so this screen owns the same
 * four fields and nothing else.
 */
export default async function EditReviewPage({ params, searchParams }: Props) {
  const state = await adminState();
  if (!state) redirect("/admin/login");
  if (state.setupRequired) redirect("/admin/setup");
  if (!state.signedIn) redirect("/admin/login");

  const { id: rawId } = await params;
  const { error } = await searchParams;
  const reviewId = Number(rawId);
  if (!Number.isInteger(reviewId) || reviewId <= 0) notFound();

  let review: Awaited<ReturnType<typeof adminReview>>;
  try {
    review = await adminReview(reviewId);
  } catch (failure) {
    if (failure instanceof ApiError && (failure.status === 401 || failure.status === 404)) notFound();
    throw failure;
  }

  async function save(formData: FormData) {
    "use server";
    const author = String(formData.get("author") ?? "").trim();
    const text = String(formData.get("text") ?? "").trim();
    const rating = Number(formData.get("rating") ?? "0");
    const status = formData.get("status") === "1";
    if (!author || !text || !Number.isInteger(rating) || rating < 1 || rating > 5) {
      redirect(`/admin/reviews/${reviewId}?error=1`);
    }
    try {
      await adminUpdateReview(reviewId, { author, text, rating, status });
    } catch (failure) {
      if (failure instanceof ApiError) redirect(`/admin/reviews/${reviewId}?error=1`);
      throw failure;
    }
    redirect("/admin/reviews?saved=1");
  }

  const stars = Math.max(1, Math.min(5, review.rating));

  return (
    <div className="space-y-4">
      <PageHeader
        title={`تقييم #${review.id}`}
        meta={review.productName || `منتج #${review.productId}`}
        action={
          <Link href="/admin/reviews" className={btnSecondary}>
            رجوع للتقييمات
          </Link>
        }
      />

      {error ? <ErrorNote>تعذّر الحفظ. راجع البيانات.</ErrorNote> : null}

      <form action={save} className="grid gap-3">
        <section className="rounded-[var(--radius-card)] border border-line bg-surface p-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-sm">
              <span className={fieldLabel}>الكاتب</span>
              <input
                name="author"
                required
                maxLength={64}
                defaultValue={review.author}
                className={`mt-1 ${input}`}
                dir="auto"
              />
            </label>
            <div className="block text-sm">
              <span className={fieldLabel}>المنتج</span>
              <Link
                href={`/admin/products/${review.productId}`}
                className="mt-1 block truncate rounded-[var(--radius-control)] border border-line bg-canvas px-3 py-2 text-sm text-brand-700 hover:underline"
                dir="auto"
              >
                {review.productName || `منتج #${review.productId}`}
              </Link>
            </div>
            <label className="block text-sm sm:col-span-2">
              <span className={fieldLabel}>النص</span>
              <textarea
                name="text"
                required
                rows={5}
                maxLength={3000}
                defaultValue={review.text}
                className={`mt-1 ${input}`}
                dir="auto"
              />
            </label>
            <fieldset className="block text-sm sm:col-span-2">
              <legend className={fieldLabel}>التصنيف</legend>
              <div className="mt-1 flex flex-wrap items-center gap-4">
                {[5, 4, 3, 2, 1].map((value) => (
                  <label key={value} className="inline-flex items-center gap-1.5 text-sm text-ink-soft">
                    <input type="radio" name="rating" value={value} defaultChecked={value === stars} required />
                    <span dir="ltr">{value}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <label className="block text-sm">
              <span className={fieldLabel}>الحالة</span>
              <select name="status" defaultValue={review.status ? "1" : "0"} className={`mt-1 ${input}`}>
                <option value="1">تمكين</option>
                <option value="0">تعطيل</option>
              </select>
            </label>
            <div className="block text-sm">
              <span className={fieldLabel}>تاريخ الإضافة</span>
              <p className="mt-1 rounded-[var(--radius-control)] border border-line bg-canvas px-3 py-2 text-sm text-muted" dir="ltr">
                {when(review.dateAdded)}
              </p>
            </div>
          </div>
        </section>

        <div className="flex items-center gap-2">
          <button type="submit" className={btnPrimary}>
            حفظ التعديل
          </button>
          <Link href="/admin/reviews" className={btnSecondary}>
            إلغاء
          </Link>
        </div>
      </form>
    </div>
  );
}
