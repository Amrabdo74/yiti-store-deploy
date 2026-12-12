"use client";

import { useCallback, useState } from "react";
import { LocaleLink } from "@/lib/i18n/link";
import { Price } from "@/components/store/price";
import { buttonClasses } from "@/components/ui/button";
import { EmptyState } from "@/components/store/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { useCart } from "@/components/store/cart-provider";
import { useT } from "@/lib/i18n/context";
import { MAX_QUANTITY, clampQuantity } from "@yiti/shared";
import { productImageUrl } from "@/lib/images";
import { SafeImage } from "@/components/store/safe-image";
import { CartExtras } from "@/components/store/cart-extras";

export default function CartPage() {
  const t = useT();
  const { items, totals, ready, setQuantity, remove } = useCart();

  // What the coupon and the shipping block below the table add to the summary.
  const [extras, setExtras] = useState<{ discount: number; shipping: number | null; shippingTitle: string }>({
    discount: 0,
    shipping: null,
    shippingTitle: "",
  });
  const onExtras = useCallback((next: typeof extras) => setExtras(next), []);
  const grandTotal = Math.max(0, totals.subtotal - extras.discount) + (extras.shipping ?? 0);
  // The old store prints the whole cart's weight above the table.
  const totalWeight = items.reduce((sum, item) => sum + (item.weight ?? 0) * item.quantity, 0);

  if (!ready) {
    return (
      <div className="mx-auto w-full max-w-4xl px-4 py-10">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="mt-6 h-40 w-full rounded-[var(--radius-card)]" />
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="mx-auto w-full max-w-4xl px-4 py-10">
        <h1 className="text-2xl font-semibold text-ink sm:text-3xl">{t("سلة الشراء")}</h1>
        <div className="mt-6">
          <EmptyState
            title={t("سلة الشراء فارغة !")}
            description={t("مفيش منتجات في السلة لحد الآن.")}
            action={
              <LocaleLink href="/" className={buttonClasses({ variant: "outline", size: "sm" })}>
                {t("متابعة")}
              </LocaleLink>
            }
          />
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-8 sm:py-10">
      <h1 className="text-2xl font-semibold text-ink sm:text-3xl">{t("سلة الشراء")}</h1>
      <p className="mt-1 text-sm text-muted">
        {totals.lineCount} {t("منتج")} · {totals.itemCount} {t("قطعة")}
        {" · "}
        {t("الوزن")}: {totalWeight.toFixed(2)} {t("كلغ")}
      </p>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_320px]">
        <div>
        <ul className="divide-y divide-line overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface">
          {items.map((item) => {
            const image = productImageUrl(item.image);
            return (
              <li key={item.productId} className="flex gap-4 p-4">
                <LocaleLink
                  href={`/product/${item.productId}`}
                  className="relative h-20 w-20 shrink-0 overflow-hidden rounded-[var(--radius-control)] bg-canvas"
                >
                  {image ? (
                    // Same fallback as the product cards: a missing or refused
                    // image shows the store logo, never a broken icon.
                    <SafeImage src={image} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <span className="flex h-full w-full items-center justify-center text-lg font-semibold text-brand-300">
                      {item.name.slice(0, 1)}
                    </span>
                  )}
                </LocaleLink>

                <div className="min-w-0 flex-1">
                  <LocaleLink
                    href={`/product/${item.productId}`}
                    className="line-clamp-2 text-sm font-medium text-ink hover:text-brand-800"
                  >
                    {item.name}
                  </LocaleLink>
                  <p className="mt-1 text-sm text-ink-soft"><Price value={item.price} /></p>

                  <div className="mt-2 flex flex-wrap items-center gap-3">
                    <div className="flex items-center rounded-[var(--radius-control)] border border-line-strong">
                      <button
                        type="button"
                        aria-label={t("تقليل الكمية")}
                        onClick={() => setQuantity(item.productId, clampQuantity(item.quantity - 1))}
                        disabled={item.quantity <= 1}
                        className="h-9 w-9 text-ink-soft transition-colors hover:text-ink disabled:opacity-40"
                      >
                        −
                      </button>
                      <span className="w-8 text-center text-sm">{item.quantity}</span>
                      <button
                        type="button"
                        aria-label={t("زيادة الكمية")}
                        onClick={() => setQuantity(item.productId, clampQuantity(item.quantity + 1))}
                        disabled={item.quantity >= MAX_QUANTITY}
                        className="h-9 w-9 text-ink-soft transition-colors hover:text-ink disabled:opacity-40"
                      >
                        +
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => remove(item.productId)}
                      className="text-xs text-muted underline-offset-4 hover:text-accent-600 hover:underline"
                    >
                      {t("إزالة")}
                    </button>

                    <span className="ms-auto text-sm font-semibold text-brand-800">
                      <Price value={item.price * item.quantity} />
                    </span>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
        <CartExtras onTotals={onExtras} />
        </div>

        <aside className="h-fit rounded-[var(--radius-card)] border border-line bg-surface p-5">
          <h2 className="text-sm font-semibold text-ink">{t("ملخص الطلب")}</h2>
          <dl className="mt-4 space-y-2 text-sm">
            <div className="flex items-center justify-between">
              <dt className="text-muted">{t("الإجمالي الفرعي")}</dt>
              <dd className="text-ink-soft"><Price value={totals.subtotal} /></dd>
            </div>
            {extras.discount > 0 ? (
              <div className="flex items-center justify-between">
                <dt className="text-muted">{t("الخصم")}</dt>
                <dd className="text-brand-800">- <Price value={extras.discount} /></dd>
              </div>
            ) : null}
            {extras.shipping !== null ? (
              <div className="flex items-center justify-between">
                <dt className="text-muted">{extras.shippingTitle || t("الشحن")}</dt>
                <dd className="text-ink-soft"><Price value={extras.shipping} /></dd>
              </div>
            ) : null}
            <div className="flex items-center justify-between border-t border-line pt-2 text-base">
              <dt className="font-semibold text-ink">{t("الإجمالي")}</dt>
              <dd className="font-semibold text-brand-800"><Price value={grandTotal} /></dd>
            </div>
          </dl>
          <LocaleLink href="/checkout" className={buttonClasses({ size: "lg", className: "mt-5 w-full" })}>
            {t("متابعة الدفع")}
          </LocaleLink>
          <LocaleLink
            href="/products"
            className="mt-3 block text-center text-xs text-muted underline-offset-4 hover:text-ink hover:underline"
          >
            {t("متابعة التصفح")}
          </LocaleLink>
        </aside>
      </div>
    </div>
  );
}
