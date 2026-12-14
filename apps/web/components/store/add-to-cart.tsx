"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useRouter } from "next/navigation";
import { useCart } from "./cart-provider";
import { useLocale } from "@/lib/i18n/context";
import { localeHref } from "@/lib/i18n/config";
import { MAX_QUANTITY, clampQuantity } from "@yiti/shared";

/**
 * Quantity picker and the add-to-cart action for one product.
 * Out-of-stock products cannot be added.
 */
import { useT } from "@/lib/i18n/context";

export function AddToCart({
  product,
  compact = false,
  showQuantityLabel = false,
}: {
  product: { id: number; name: string; image: string | null; model: string; price: number; inStock: boolean };
  /** One row, for the list view: quantity, then the button, nothing stacked. */
  compact?: boolean;
  /** The old store names the quantity field before it, in its quick view. */
  showQuantityLabel?: boolean;
}) {
  const t = useT();
  const locale = useLocale();
  const router = useRouter();
  const { add } = useCart();
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);

  const step = (delta: number) => {
    setQuantity((current) => clampQuantity(current + delta));
    setAdded(false);
  };

  return (
    <div className={compact ? "space-y-2" : "space-y-3"}>
      {showQuantityLabel ? (
        <span className="block text-xs font-medium text-ink-soft">{t("الكمية")}</span>
      ) : null}
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center rounded-[var(--radius-control)] border border-line-strong bg-surface">
          <button
            type="button"
            onClick={() => step(-1)}
            disabled={!product.inStock || quantity <= 1}
            aria-label={t("تقليل الكمية")}
            className="h-11 w-11 text-lg text-ink-soft transition-colors hover:text-ink disabled:opacity-40"
          >
            −
          </button>
          <span aria-live="polite" className="w-10 text-center text-sm font-medium text-ink">
            {quantity}
          </span>
          <button
            type="button"
            onClick={() => step(1)}
            disabled={!product.inStock || quantity >= MAX_QUANTITY}
            aria-label={t("زيادة الكمية")}
            className="h-11 w-11 text-lg text-ink-soft transition-colors hover:text-ink disabled:opacity-40"
          >
            +
          </button>
        </div>

        <Button
          size="lg"
          disabled={!product.inStock}
          onClick={() => {
            add({
              productId: product.id,
              name: product.name,
              image: product.image,
              model: product.model,
              price: product.price,
              quantity,
            });
            setAdded(true);
          }}
          className="min-w-40 flex-1 sm:flex-none"
        >
          {product.inStock ? t("أضف للسلة") : t("غير متوفر")}
        </Button>

        {/* The old product page offers this next to the cart button: add the
            item and go straight to checkout. */}
        <Button
          variant="outline"
          size="lg"
          disabled={!product.inStock}
          onClick={() => {
            add({
              productId: product.id,
              name: product.name,
              image: product.image,
              model: product.model,
              price: product.price,
              quantity,
            });
            router.push(localeHref(locale, "/checkout"));
          }}
          className="min-w-36 flex-1 sm:flex-none"
        >
          {t("أشترى الأن")}
        </Button>

        {/* The old product page keeps a «رجوع» button beside the buy buttons. */}
        <Button variant="outline" size="lg" onClick={() => router.back()} className="min-w-28 flex-1 sm:flex-none">
          {t("رجوع")}
        </Button>
      </div>

      <p aria-live="polite" className="min-h-5 text-xs text-brand-700">
        {added ? `${t("تمت إضافة")} ${quantity} ${t("إلى السلة.")}` : ""}
      </p>
    </div>
  );
}
