"use client";

import { useEffect, useState } from "react";
import { LocaleLink } from "@/lib/i18n/link";
import { useT } from "@/lib/i18n/context";
import { Price } from "./price";
import { SafeImage } from "./safe-image";
import { AddToCart } from "./add-to-cart";
import { productImageUrl } from "@/lib/images";
import type { ProductCard as ProductCardData } from "@yiti/shared";

/**
 * The old store's Quick View: the picture, the price and add-to-cart without
 * leaving the listing. Everything it shows is already on the card, so opening
 * it costs no request.
 */
export function QuickView({ product, locale }: { product: ProductCardData; locale: string }) {
  const t = useT();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="rounded-full bg-surface/90 px-3 py-1.5 text-xs font-medium text-ink-soft shadow-sm backdrop-blur transition-colors hover:bg-surface hover:text-brand-800"
      >
        {t("نظرة سريعة")}
      </button>

      {open ? (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-ink/50 p-0 sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={product.name}
          onClick={() => setOpen(false)}
        >
          <div
            className="w-full max-w-lg overflow-hidden rounded-t-[var(--radius-card)] bg-surface sm:rounded-[var(--radius-card)]"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-line px-4 py-3">
              <h2 className="text-sm font-semibold text-ink">{product.name}</h2>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label={t("إغلاق")}
                className="rounded-[var(--radius-control)] px-2 py-1 text-xs text-muted hover:bg-canvas"
              >
                ✕
              </button>
            </div>
            <div className="grid gap-4 p-4 sm:grid-cols-2">
              <div className="overflow-hidden rounded-[var(--radius-card)] bg-canvas">
                <SafeImage
                  src={productImageUrl(product.image)}
                  className="h-56 w-full object-cover"
                  fallbackClassName="flex h-56 w-full items-center justify-center bg-gradient-to-br from-brand-50 to-canvas"
                  logoClassName="h-1/3 w-1/3 object-contain opacity-50"
                />
              </div>
              <div className="space-y-3">
                <p className="flex items-baseline gap-2">
                  <Price value={product.price} locale={locale} />
                  {product.compareAt && product.compareAt > product.price ? (
                    <span className="text-xs text-muted line-through">
                      <Price value={product.compareAt} locale={locale} />
                    </span>
                  ) : null}
                </p>
                <p className="text-xs text-muted">
                  {product.inStock ? t("متوفر") : t("غير متوفر حاليًا")}
                </p>
                {product.inStock ? (
                  <AddToCart
                    product={{
                      id: product.id,
                      name: product.name,
                      image: product.image,
                      model: product.model ?? "",
                      price: product.price,
                      inStock: product.inStock,
                    }}
                  />
                ) : null}
                <LocaleLink
                  href={`/product/${product.id}`}
                  className="inline-block text-xs text-brand-700 hover:underline"
                  onClick={() => setOpen(false)}
                >
                  {t("كل تفاصيل المنتج")}
                </LocaleLink>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
