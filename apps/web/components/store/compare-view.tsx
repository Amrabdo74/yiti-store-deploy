"use client";

import { useEffect, useState } from "react";
import type { ProductCard as ProductCardData } from "@yiti/shared";
import { useLocale, useT } from "@/lib/i18n/context";
import { useSaved } from "./saved-provider";
import { EmptyState } from "./empty-state";
import { SafeImage } from "./safe-image";
import { Price } from "./price";
import { Button } from "@/components/ui/button";
import { LocaleLink } from "@/lib/i18n/link";
import { productImageUrl } from "@/lib/images";

/**
 * The compare table.
 *
 * Columns are products, rows are the facts a shopper weighs: picture, price,
 * availability, brand and the store's product code. Everything comes from the
 * catalogue at open time, so two products are never compared on stale prices.
 */
export function CompareView() {
  const t = useT();
  const locale = useLocale();
  const { compare, ready, removeCompare, clearCompare } = useSaved();
  const [items, setItems] = useState<ProductCardData[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");

  useEffect(() => {
    if (!ready) return;
    if (compare.length === 0) {
      setItems([]);
      setStatus("ready");
      return;
    }
    let live = true;
    setStatus("loading");
    fetch(`/api/batch?ids=${compare.join(",")}&lang=${locale}`)
      .then((response) => response.json())
      .then((data: { items?: ProductCardData[]; error?: string }) => {
        if (!live) return;
        setItems(data.items ?? []);
        setStatus(data.error ? "error" : "ready");
      })
      .catch(() => {
        if (live) setStatus("error");
      });
    return () => {
      live = false;
    };
  }, [compare, ready, locale]);

  if (!ready || status === "loading") {
    return <p className="py-10 text-center text-sm text-muted">{t("بنحمّل المقارنة…")}</p>;
  }

  if (status === "error") {
    return <p className="py-10 text-center text-sm text-accent-600">{t("تعذّر تحميل المقارنة. جرّب تحديث الصفحة.")}</p>;
  }

  if (items.length === 0) {
    return (
      <EmptyState
        title={t("مفيش منتجات في المقارنة")}
        description={t("أضف لحد أربعة منتجات من زر المقارنة في أي منتج، وهنعرضهم جنب بعض.")}
        action={
          <LocaleLink href="/products">
            <Button size="lg">{t("اتفرج على المنتجات")}</Button>
          </LocaleLink>
        }
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <button
          type="button"
          onClick={clearCompare}
          className="text-xs text-ink-soft underline-offset-4 hover:text-accent-600 hover:underline"
        >
          {t("فضّي المقارنة")}
        </button>
      </div>

      <div className="overflow-x-auto rounded-[var(--radius-card)] border border-line bg-surface">
        <table className="w-full min-w-[36rem] table-fixed border-collapse text-sm">
          <tbody>
            <tr>
              <th scope="row" className="w-28 border-b border-line bg-canvas/60 p-3 text-start text-xs font-medium text-muted">
                {t("المنتج")}
              </th>
              {items.map((product) => (
                <td key={product.id} className="border-b border-line p-3 align-top">
                  <LocaleLink href={`/product/${product.id}`} className="block">
                    <div className="mb-2 aspect-square overflow-hidden rounded-[var(--radius-control)] bg-canvas">
                      <SafeImage
                        src={productImageUrl(product.image)}
                        className="h-full w-full object-cover"
                        fallbackClassName="flex h-full w-full items-center justify-center"
                        logoClassName="h-1/3 w-1/3 object-contain opacity-50"
                      />
                    </div>
                    <span className="line-clamp-2 text-sm font-medium text-ink hover:text-brand-800">{product.name}</span>
                  </LocaleLink>
                </td>
              ))}
            </tr>

            <tr>
              <th scope="row" className="border-b border-line bg-canvas/60 p-3 text-start text-xs font-medium text-muted">
                {t("السعر")}
              </th>
              {items.map((product) => (
                <td key={product.id} className="border-b border-line p-3 align-top">
                  <span className="font-semibold text-brand-800">
                    <Price value={product.price} locale={locale} />
                  </span>
                  {product.compareAt ? (
                    <span className="ms-2 text-xs text-ink-soft line-through">
                      <Price value={product.compareAt} locale={locale} />
                    </span>
                  ) : null}
                </td>
              ))}
            </tr>

            <tr>
              <th scope="row" className="border-b border-line bg-canvas/60 p-3 text-start text-xs font-medium text-muted">
                {t("التوفر")}
              </th>
              {items.map((product) => (
                <td key={product.id} className="border-b border-line p-3 align-top">
                  {product.inStock ? (
                    <span className="text-brand-800">{t("متوفر")}</span>
                  ) : (
                    <span className="text-ink-soft">{t("غير متوفر حاليًا")}</span>
                  )}
                </td>
              ))}
            </tr>

            <tr>
              <th scope="row" className="border-b border-line bg-canvas/60 p-3 text-start text-xs font-medium text-muted">
                {t("الماركة")}
              </th>
              {items.map((product) => (
                <td key={product.id} className="border-b border-line p-3 align-top text-ink-soft">
                  {product.manufacturer ?? "—"}
                </td>
              ))}
            </tr>

            <tr>
              <th scope="row" className="border-b border-line bg-canvas/60 p-3 text-start text-xs font-medium text-muted">
                {t("كود المنتج")}
              </th>
              {items.map((product) => (
                <td key={product.id} className="border-b border-line p-3 align-top text-ink-soft" dir="ltr">
                  {product.model ?? "—"}
                </td>
              ))}
            </tr>

            <tr>
              <th scope="row" className="bg-canvas/60 p-3" />
              {items.map((product) => (
                <td key={product.id} className="p-3 align-top">
                  <div className="flex flex-col gap-2">
                    <LocaleLink href={`/product/${product.id}`}>
                      <Button size="sm" className="w-full">
                        {t("اعرض المنتج")}
                      </Button>
                    </LocaleLink>
                    <button
                      type="button"
                      onClick={() => removeCompare(product.id)}
                      className="text-xs text-ink-soft underline-offset-4 hover:text-accent-600 hover:underline"
                    >
                      {t("إزالة من المقارنة")}
                    </button>
                  </div>
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
