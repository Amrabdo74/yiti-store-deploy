"use client";

import { useState } from "react";
import { useT } from "@/lib/i18n/context";
import { SaveButtons } from "./save-buttons";
import { QuickView } from "./quick-view";
import type { ProductCard as ProductCardData } from "@yiti/shared";

/**
 * The three things a card offers without opening the product: wishlist,
 * compare and a quick look.
 *
 * On a wide screen they sit on the picture's right edge and fade in on hover,
 * which is where the old store put them. On a phone they would cover the
 * picture, so they stay hidden behind one small button and appear when the
 * shopper asks for them. The side is the physical right in both languages: the
 * buttons are a fixed control, not text that follows the reading direction.
 */
export function ProductCardActions({ product }: { product: ProductCardData; locale?: string }) {
  const t = useT();
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-label={open ? t("إخفاء أدوات المنتج") : t("أدوات المنتج")}
        className="absolute right-2 top-2 z-20 flex h-8 w-8 items-center justify-center rounded-full border border-line bg-surface/90 text-ink-soft shadow-sm backdrop-blur transition-colors hover:text-brand-800 sm:hidden"
      >
        <svg viewBox="0 0 20 20" aria-hidden="true" className="h-4 w-4" fill="currentColor">
          <circle cx="4" cy="10" r="1.6" />
          <circle cx="10" cy="10" r="1.6" />
          <circle cx="16" cy="10" r="1.6" />
        </svg>
      </button>

      <div
        className={`absolute right-2 top-12 z-10 flex-col items-end gap-1.5 ${
          open ? "flex" : "hidden"
        } sm:top-2 sm:flex sm:opacity-0 sm:transition-opacity sm:group-hover:opacity-100 sm:group-focus-within:opacity-100`}
      >
        <SaveButtons productId={product.id} />
        <QuickView product={product} />
      </div>
    </>
  );
}
