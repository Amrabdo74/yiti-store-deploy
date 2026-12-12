"use client";

import { useT } from "@/lib/i18n/context";
import { useSaved } from "./saved-provider";

/**
 * The two small buttons that save a product: a heart for the wishlist and a
 * compare toggle.
 *
 * They sit on the card's picture corner, above the link to the product, and
 * never navigate: each is its own button with its own label for screen readers.
 */
export function SaveButtons({ productId, tone = "light" }: { productId: number; tone?: "light" | "dark" }) {
  const t = useT();
  const { inWishlist, inCompare, toggleWishlist, toggleCompare, ready } = useSaved();
  const saved = inWishlist(productId);
  const comparing = inCompare(productId);

  const base =
    "flex h-8 w-8 items-center justify-center rounded-full border shadow-sm backdrop-blur transition-colors";
  const idle =
    tone === "dark"
      ? "border-white/30 bg-black/25 text-white hover:bg-black/40"
      : "border-line bg-surface/90 text-ink-soft hover:border-brand-700 hover:text-brand-800";
  const active = "border-brand-700 bg-brand-700 text-white hover:bg-brand-800";

  return (
    <div className="flex flex-col gap-1.5">
      <button
        type="button"
        onClick={() => toggleWishlist(productId)}
        aria-pressed={saved}
        aria-label={saved ? t("إزالة من المفضلة") : t("أضف للمفضلة")}
        title={saved ? t("إزالة من المفضلة") : t("أضف للمفضلة")}
        className={`${base} ${saved ? active : idle}`}
      >
        <svg viewBox="0 0 20 20" aria-hidden="true" className="h-4 w-4">
          <path
            d="M10 16.5S3.5 12.7 3.5 8.4A3.4 3.4 0 0110 6.6a3.4 3.4 0 016.5 1.8c0 4.3-6.5 8.1-6.5 8.1z"
            fill={saved ? "currentColor" : "none"}
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
        </svg>
      </button>
      <button
        type="button"
        onClick={() => toggleCompare(productId)}
        aria-pressed={comparing}
        aria-label={comparing ? t("إزالة من المقارنة") : t("أضف للمقارنة")}
        title={comparing ? t("إزالة من المقارنة") : t("أضف للمقارنة")}
        className={`${base} ${comparing ? active : idle} ${ready ? "" : "opacity-60"}`}
      >
        <svg viewBox="0 0 20 20" aria-hidden="true" className="h-4 w-4">
          <path d="M4 4v12M10 4v12M16 4v12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M2.5 9h3M8.5 6h3M14.5 11h3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      </button>
    </div>
  );
}

/**
 * The same two actions as labelled buttons, for the product page itself.
 *
 * The old product page had them beside the buy button, with words rather than
 * icons, so a shopper can see the product is saved without hovering an icon.
 */
export function ProductSaveActions({ productId }: { productId: number }) {
  const t = useT();
  const { inWishlist, inCompare, toggleWishlist, toggleCompare, ready } = useSaved();
  const saved = ready && inWishlist(productId);
  const comparing = ready && inCompare(productId);

  const base = "flex flex-1 items-center justify-center gap-2 border px-3 py-2.5 text-sm transition-colors";
  const idle = "border-line bg-surface text-ink-soft hover:border-brand-700 hover:text-brand-800";
  const active = "border-brand-700 bg-brand-50 text-brand-800";

  return (
    <div className="flex flex-wrap gap-2">
      <button
        type="button"
        aria-pressed={saved}
        onClick={() => toggleWishlist(productId)}
        className={`${base} ${saved ? active : idle}`}
      >
        <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className="h-4 w-4">
          <path
            d="M10 16.5S3.5 12.7 3.5 8.4A3.4 3.4 0 0110 6.6a3.4 3.4 0 016.5 1.8c0 4.3-6.5 8.1-6.5 8.1z"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinejoin="round"
            fill={saved ? "currentColor" : "none"}
          />
        </svg>
        {saved ? t("في المفضلة") : t("أضف للمفضلة")}
      </button>

      <button
        type="button"
        aria-pressed={comparing}
        onClick={() => toggleCompare(productId)}
        className={`${base} ${comparing ? active : idle}`}
      >
        <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className="h-4 w-4">
          <path d="M4 4v12M10 4v12M16 4v12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M2.5 9h3M8.5 6h3M14.5 11h3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
        {comparing ? t("في المقارنة") : t("أضف للمقارنة")}
      </button>
    </div>
  );
}
