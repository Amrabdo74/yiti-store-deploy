"use client";

import { useEffect, useState } from "react";
import type { ProductCard as ProductCardData } from "@yiti/shared";
import { useLocale, useT } from "@/lib/i18n/context";
import { ProductCard } from "./product-card";
import { useSaved } from "./saved-provider";
import { EmptyState } from "./empty-state";
import { Button } from "@/components/ui/button";
import { LocaleLink } from "@/lib/i18n/link";

type State = { status: "idle" | "loading" | "ready" | "error"; items: ProductCardData[] };

/**
 * The wishlist page.
 *
 * The ids come from this browser, the products come from the catalogue, so a
 * saved product always shows today's price and name. A product that has since
 * been removed from the store simply drops out of the list.
 */
export function WishlistView() {
  const t = useT();
  const locale = useLocale();
  const { wishlist, ready, removeWishlist } = useSaved();
  const [state, setState] = useState<State>({ status: "idle", items: [] });

  useEffect(() => {
    if (!ready) return;
    if (wishlist.length === 0) {
      setState({ status: "ready", items: [] });
      return;
    }
    let live = true;
    setState((current) => ({ ...current, status: "loading" }));
    fetch(`/api/batch?ids=${wishlist.join(",")}&lang=${locale}`)
      .then((response) => response.json())
      .then((data: { items?: ProductCardData[]; error?: string }) => {
        if (!live) return;
        setState({ status: data.error ? "error" : "ready", items: data.items ?? [] });
      })
      .catch(() => {
        if (live) setState({ status: "error", items: [] });
      });
    return () => {
      live = false;
    };
  }, [wishlist, ready, locale]);

  if (!ready || state.status === "loading") {
    return <p className="py-10 text-center text-sm text-muted">{t("بنحمّل المفضلة…")}</p>;
  }

  if (state.status === "error") {
    return <p className="py-10 text-center text-sm text-accent-600">{t("تعذّر تحميل المفضلة. جرّب تحديث الصفحة.")}</p>;
  }

  if (state.items.length === 0) {
    return (
      <EmptyState
        title={t("مفيش منتجات في المفضلة")}
        description={t("اضغط على القلب في أي منتج وهتلاقيه هنا.")}
        action={
          <LocaleLink href="/products">
            <Button size="lg">{t("اتفرج على المنتجات")}</Button>
          </LocaleLink>
        }
      />
    );
  }

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
      {state.items.map((product) => (
        <div key={product.id} className="relative">
          <ProductCard product={product} locale={locale} />
          <button
            type="button"
            onClick={() => removeWishlist(product.id)}
            className="mt-2 w-full rounded-[var(--radius-control)] border border-line px-2 py-1.5 text-xs text-ink-soft transition-colors hover:border-accent-500 hover:text-accent-600"
          >
            {t("إزالة من المفضلة")}
          </button>
        </div>
      ))}
    </div>
  );
}
