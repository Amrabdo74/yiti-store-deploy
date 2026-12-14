"use client";

import { useState } from "react";
import { useLocale, useT } from "@/lib/i18n/context";
import { localeHref } from "@/lib/i18n/config";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type Option = { id: number; name: string };

/**
 * The search page's own box above the results, the way the old store has it: a
 * term, a category, and the two switches that say how far the search reaches.
 */
export function SearchCriteria({
  term,
  categoryId,
  inSubcategories,
  inDescriptions,
  categories,
}: {
  term: string;
  categoryId?: number;
  inSubcategories: boolean;
  inDescriptions: boolean;
  categories: Option[];
}) {
  const t = useT();
  const locale = useLocale();
  const router = useRouter();
  const [value, setValue] = useState(term);
  const [category, setCategory] = useState(categoryId !== undefined ? String(categoryId) : "");
  const [subcats, setSubcats] = useState(inSubcategories);
  const [descriptions, setDescriptions] = useState(inDescriptions);

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const params = new URLSearchParams();
    if (value.trim() !== "") params.set("q", value.trim());
    if (category !== "") params.set("category", category);
    if (subcats) params.set("subcats", "1");
    if (descriptions) params.set("desc", "1");
    const query = params.toString();
    router.push(localeHref(locale, query ? `/search?${query}` : "/search"));
  };

  return (
    <form onSubmit={submit} className="border border-line bg-surface p-4">
      <p className="mb-3 text-sm font-semibold text-ink">{t("معايير البحث")}</p>
      <div className="grid gap-3 sm:grid-cols-[1fr_220px_auto]">
        <Input
          name="q"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          placeholder={t("كلمة البحث")}
          aria-label={t("كلمة البحث")}
        />
        <select
          name="category"
          value={category}
          onChange={(event) => setCategory(event.target.value)}
          aria-label={t("جميع الأقسام")}
          className="h-11 border border-line bg-surface px-3 text-sm text-ink"
        >
          <option value="">{t("جميع الأقسام")}</option>
          {categories.map((option) => (
            <option key={option.id} value={option.id}>
              {option.name}
            </option>
          ))}
        </select>
        <Button type="submit">{t("بحث")}</Button>
      </div>
      <div className="mt-3 flex flex-wrap gap-4 text-sm text-ink-soft">
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            name="subcats"
            checked={subcats}
            onChange={(event) => setSubcats(event.target.checked)}
            className="h-4 w-4 accent-[var(--color-brand-700)]"
          />
          {t("البحث في الأقسام الفرعية")}
        </label>
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            name="desc"
            checked={descriptions}
            onChange={(event) => setDescriptions(event.target.checked)}
            className="h-4 w-4 accent-[var(--color-brand-700)]"
          />
          {t("البحث في تفاصيل المنتجات")}
        </label>
      </div>
    </form>
  );
}
