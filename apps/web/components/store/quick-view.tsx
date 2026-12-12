"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { LocaleLink } from "@/lib/i18n/link";
import { useLocale, useT } from "@/lib/i18n/context";
import { Price } from "./price";
import { SafeImage } from "./safe-image";
import { AddToCart } from "./add-to-cart";
import { SaveButtons } from "./save-buttons";
import { productImageUrl } from "@/lib/images";
import type { ProductCard as ProductCardData } from "@yiti/shared";

/** How much of the description the modal shows before it offers the rest. */
const CLAMPED = 240;

/**
 * The old store's Quick View: the picture, the price and add-to-cart without
 * leaving the listing.
 *
 * The card carries the name and the price, so the description is asked for when
 * the modal opens - one request for the one product being looked at, which is
 * what the old store's modal shows in full.
 */
export function QuickView({ product }: { product: ProductCardData; locale?: string }) {
  const t = useT();
  const locale = useLocale();
  const [open, setOpen] = useState(false);
  const [description, setDescription] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);

  const discount =
    product.compareAt && product.compareAt > product.price
      ? {
          saving: product.compareAt - product.price,
          percent: Math.round(((product.compareAt - product.price) / product.compareAt) * 100),
        }
      : null;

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

  // The description is fetched the first time the modal is opened.
  useEffect(() => {
    if (!open || description !== null) return;
    let cancelled = false;
    fetch(`/api/product-description?id=${product.id}&lang=${locale}`, { cache: "force-cache" })
      .then((response) => (response.ok ? response.json() : { description: "" }))
      .then((body: { description?: string }) => {
        if (!cancelled) setDescription(body.description ?? "");
      })
      .catch(() => {
        if (!cancelled) setDescription("");
      });
    return () => {
      cancelled = true;
    };
  }, [open, description, product.id, locale]);

  const text = description ?? "";
  const long = text.length > CLAMPED;
  const shown = expanded || !long ? text : `${text.slice(0, CLAMPED).trimEnd()}…`;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="rounded-full bg-surface/90 px-3 py-1.5 text-xs font-medium text-ink-soft shadow-sm backdrop-blur transition-colors hover:bg-surface hover:text-brand-800"
      >
        {t("نظرة سريعة")}
      </button>

      {open && typeof document !== "undefined"
        ? createPortal(
            <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-ink/50 p-0 sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={product.name}
          onClick={() => setOpen(false)}
        >
          <div
            className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-t-[var(--radius-card)] bg-surface sm:rounded-[var(--radius-card)]"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-line px-4 py-3">
              <div className="min-w-0">
                <h2 className="text-sm font-semibold text-ink">{product.name}</h2>
                {product.model ? <p className="mt-0.5 text-xs text-muted">{product.model}</p> : null}
              </div>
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
              <div className="relative h-56 self-start overflow-hidden rounded-[var(--radius-card)] bg-canvas sm:h-64">
                <SafeImage
                  src={productImageUrl(product.image)}
                  className="h-full w-full object-cover"
                  fallbackClassName="flex h-full w-full items-center justify-center bg-gradient-to-br from-brand-50 to-canvas"
                  logoClassName="h-1/3 w-1/3 object-contain opacity-50"
                />
                {/* The picture carries the discount, or says the product is new. */}
                <span className="absolute start-2 top-2 rounded bg-[#e02b27] px-1.5 py-0.5 text-[11px] font-semibold text-white">
                  {discount ? `-${discount.percent} %` : t("جديد")}
                </span>
              </div>

              <div className="space-y-3">
                <p className="flex flex-wrap items-baseline gap-2">
                  <Price value={product.price} locale={locale} />
                  {discount ? (
                    <span className="text-xs text-muted line-through">
                      <Price value={product.compareAt ?? 0} locale={locale} />
                    </span>
                  ) : null}
                </p>

                {/* The saving, with its amount and its share, only when there is one. */}
                {discount ? (
                  <p className="text-xs font-medium text-accent-600">
                    {t("وفّر")} <Price value={discount.saving} locale={locale} /> — {discount.percent} %
                  </p>
                ) : null}

                <p className="text-xs text-muted">
                  {t("التوفر")}: {product.inStock ? t("متوفر") : t("غير متوفر حاليًا")}
                </p>

                {text !== "" ? (
                  <div className="text-xs leading-6 text-ink-soft">
                    <p className="whitespace-pre-line">{shown}</p>
                    {long ? (
                      <button
                        type="button"
                        onClick={() => setExpanded((value) => !value)}
                        className="mt-1 text-xs font-medium text-brand-700 hover:underline"
                      >
                        {expanded ? t("أقل") : t("المزيد")}
                      </button>
                    ) : null}
                  </div>
                ) : null}

                <div className="flex items-center gap-2">
                  <SaveButtons productId={product.id} />
                  <span className="text-xs text-muted">{t("أضف للمفضلة أو المقارنة")}</span>
                </div>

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
                    showQuantityLabel
                  />
                ) : null}

                <LocaleLink
                  href={`/product/${product.id}`}
                  className="inline-block text-xs text-brand-700 hover:underline"
                  onClick={() => setOpen(false)}
                >
                  {t("مزيد من التفاصيل")}
                </LocaleLink>
              </div>
            </div>
          </div>
        </div>,
            document.body,
          )
        : null}
    </>
  );
}
