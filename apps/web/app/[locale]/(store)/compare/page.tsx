"use client";

import { CompareView } from "@/components/store/compare-view";
import { useT } from "@/lib/i18n/context";

export default function ComparePage() {
  const t = useT();
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:py-10">
      <h1 className="text-2xl font-semibold text-ink sm:text-3xl">{t("مقارنة المنتجات")}</h1>
      <p className="mt-1 text-sm text-muted">{t("حط المنتجات اللي بتفكر فيها جنب بعض وقارن السعر والتوفر.")}</p>
      <div className="mt-6">
        <CompareView />
      </div>
    </div>
  );
}
