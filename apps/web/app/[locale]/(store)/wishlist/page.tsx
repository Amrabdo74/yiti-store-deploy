"use client";

import { WishlistView } from "@/components/store/wishlist-view";
import { useT } from "@/lib/i18n/context";

export default function WishlistPage() {
  const t = useT();
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:py-10">
      <h1 className="text-2xl font-semibold text-ink sm:text-3xl">{t("المفضلة")}</h1>
      <p className="mt-1 text-sm text-muted">{t("المنتجات اللي حفظتها في المتصفح ده.")}</p>
      <div className="mt-6">
        <WishlistView />
      </div>
    </div>
  );
}
