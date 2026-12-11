"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { translate } from "@/lib/i18n/dictionaries";
import type { Locale } from "@/lib/i18n/config";

/**
 * Writes a product review.
 *
 * The review is stored unapproved, so the form says so instead of pretending it
 * appeared. A signed-out shopper may still review, because the store allows it.
 */
/**
 * The language is handed in by the page rather than read from context: this
 * form is rendered inside a streamed shell, where the context still holds the
 * default language and an English page came out in Arabic.
 */
export function ReviewForm({ productId, locale }: { productId: number; locale: Locale }) {
  const t = (source: string) => translate(locale, source);
  const [author, setAuthor] = useState("");
  const [rating, setRating] = useState("5");
  const [text, setText] = useState("");
  const [state, setState] = useState<{ pending: boolean; message?: string; error?: string }>({
    pending: false,
  });

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setState({ pending: true });
    try {
      const response = await fetch("/api/reviews", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ productId, author, text, rating: Number(rating) }),
      });
      const result = (await response.json()) as { reviewId?: number; error?: string };
      if (!response.ok) {
        setState({ pending: false, error: result.error ?? t("تعذّر إرسال التقييم.") });
        return;
      }
      setState({
        pending: false,
        message: t("تم إرسال تقييمك، وهينشر بعد المراجعة."),
      });
      setAuthor("");
      setText("");
      setRating("5");
    } catch {
      setState({ pending: false, error: t("تعذّر إرسال التقييم. جرّب تاني.") });
    }
  };

  return (
    <form onSubmit={submit} className="mt-6 rounded-[var(--radius-card)] border border-line bg-surface p-4">
      <h3 className="text-sm font-semibold text-ink">{t("اكتب تقييمك")}</h3>
      <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_140px]">
        <label className="block text-xs">
          <span className="mb-1.5 block font-medium text-ink-soft">{t("الاسم")}</span>
          <Input value={author} onChange={(event) => setAuthor(event.target.value)} required minLength={2} maxLength={64} />
        </label>
        <label className="block text-xs">
          <span className="mb-1.5 block font-medium text-ink-soft">{t("التقييم")}</span>
          <select
            value={rating}
            onChange={(event) => setRating(event.target.value)}
            className="w-full rounded-[var(--radius-control)] border border-line-strong bg-surface px-3 py-2.5 text-sm text-ink"
          >
            {[5, 4, 3, 2, 1].map((value) => (
              <option key={value} value={value}>
                {"★".repeat(value)} ({value})
              </option>
            ))}
          </select>
        </label>
        <label className="block text-xs sm:col-span-2">
          <span className="mb-1.5 block font-medium text-ink-soft">{t("رأيك")}</span>
          <textarea
            value={text}
            onChange={(event) => setText(event.target.value)}
            required
            minLength={5}
            maxLength={3000}
            rows={3}
            className="w-full rounded-[var(--radius-control)] border border-line-strong bg-surface px-3.5 py-2.5 text-sm text-ink"
          />
        </label>
      </div>
      <div className="mt-3 flex items-center gap-3">
        <Button type="submit" size="sm" disabled={state.pending}>
          {state.pending ? t("بيتبعت…") : t("إرسال التقييم")}
        </Button>
        {state.message ? <span className="text-xs text-brand-800">{state.message}</span> : null}
        {state.error ? <span className="text-xs text-accent-600">{state.error}</span> : null}
      </div>
    </form>
  );
}
