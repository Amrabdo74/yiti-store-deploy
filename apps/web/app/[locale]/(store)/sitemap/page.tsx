import type { Metadata } from "next";
import { translator, type Translate } from "@/lib/i18n/dictionaries";
import { normalizeLocale } from "@/lib/i18n/config";
import { LocaleLink } from "@/lib/i18n/link";
import { Suspense } from "react";
import { Breadcrumbs } from "@/components/store/breadcrumbs";
import { DataUnavailable } from "@/components/store/data-unavailable";
import { Skeleton } from "@/components/ui/skeleton";
import { INFO_PAGE_SLUGS, getInfoPage } from "@/content/pages";
import { loadStoreData, type LoadState } from "@/lib/catalog-load";
import { getCategoryCounts, getCategoryTree } from "@/lib/api/categories";
import type { CategoryNode } from "@yiti/shared";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const t = translator(normalizeLocale((await params).locale));
  return { title: t("خريطة الموقع") };
}

export default async function SitemapPage({ params }: { params: Promise<{ locale: string }> }) {
  const locale = normalizeLocale((await params).locale);
  const t = translator(locale);
  const pages = INFO_PAGE_SLUGS.map((slug) => getInfoPage(slug)).filter(
    (page): page is NonNullable<typeof page> => page !== null,
  );

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:py-10">
      <Breadcrumbs items={[{ label: t("الرئيسية"), href: "/" }, { label: t("خريطة الموقع") }]} />
      <h1 className="mt-5 text-2xl font-semibold text-ink sm:text-3xl">{t("خريطة الموقع")}</h1>

      <div className="mt-8 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
        <section>
          <h2 className="text-sm font-semibold text-ink">{t("المتجر")}</h2>
          <ul className="mt-3 space-y-2 text-sm text-ink-soft">
            <li><LocaleLink href="/" className="hover:text-brand-800">{t("الرئيسية")}</LocaleLink></li>
            <li><LocaleLink href="/products" className="hover:text-brand-800">{t("كل المنتجات")}</LocaleLink></li>
            <li><LocaleLink href="/search" className="hover:text-brand-800">{t("البحث")}</LocaleLink></li>
            <li><LocaleLink href="/brands" className="hover:text-brand-800">{t("العلامات التجارية")}</LocaleLink></li>
          </ul>
        </section>

        <section>
          <h2 className="text-sm font-semibold text-ink">{t("الصفحات")}</h2>
          <ul className="mt-3 space-y-2 text-sm text-ink-soft">
            {pages.map((page) => (
              <li key={page.slug}>
                <LocaleLink href={`/${page.slug}`} className="hover:text-brand-800">{normalizeLocale(locale) === "en" ? page.titleEn : page.title}</LocaleLink>
              </li>
            ))}
            <li><LocaleLink href="/contact" className="hover:text-brand-800">{t("تواصل معنا")}</LocaleLink></li>
            <li><LocaleLink href="/sitemap" className="hover:text-brand-800">{t("خريطة الموقع")}</LocaleLink></li>
          </ul>
        </section>

        <section className="sm:col-span-2 lg:col-span-3">
          <h2 className="text-sm font-semibold text-ink">{t("الأقسام")}</h2>
          <Suspense fallback={<Skeleton className="mt-3 h-40 w-full" />}>
            <CategoriesSection t={t} />
          </Suspense>
        </section>
      </div>

    </div>
  );
}

async function CategoriesSection({ t }: { t: Translate }) {
  const state = await loadStoreData<CategoryNode[]>(
    "sitemap",
    async ({ languageId, lang }): Promise<LoadState<CategoryNode[]>> => {
      const [tree, counts] = await Promise.all([
        getCategoryTree({ languageId, lang }),
        getCategoryCounts().catch(() => new Map<number, number>()),
      ]);
      return { status: "ready", data: pruneEmpty(tree, counts) };
    },
  );

  if (state.status !== "ready") {
    return (
      <div className="mt-3">
        <DataUnavailable section={t("الأقسام")} />
      </div>
    );
  }

  return (
    <ul className="mt-3 grid gap-x-8 gap-y-2 text-sm text-ink-soft sm:grid-cols-2 lg:grid-cols-3">
      {state.data.map((category) => (
        <li key={category.id}>
          <CategoryLink category={category} />
        </li>
      ))}
    </ul>
  );
}

/**
 * The catalogue holds same-named copies of a category, one per storefront, so
 * the map lists each name once and keeps the copy that carries the products.
 */
function pruneEmpty(nodes: CategoryNode[], counts: Map<number, number>): CategoryNode[] {
  const kept = nodes.map((node): CategoryNode => ({ ...node, children: pruneEmpty(node.children, counts) }));

  // The catalogue holds same-named copies of a category (one per storefront);
  // the map lists each name once, keeping the copy that carries the products.
  const byName = new Map<string, CategoryNode>();
  for (const node of kept) {
    const key = node.name.trim();
    const existing = byName.get(key);
    if (!existing || (counts.get(node.id) ?? 0) > (counts.get(existing.id) ?? 0)) byName.set(key, node);
  }
  return [...byName.values()];
}

function CategoryLink({ category, depth = 0 }: { category: CategoryNode; depth?: number }) {
  return (
    <>
      <LocaleLink href={`/category/${category.id}`} className="hover:text-brand-800">
        {category.name}
      </LocaleLink>
      {category.children.length > 0 && depth < 4 ? (
        <ul className={depth === 0 ? "mt-1.5 space-y-1.5 ps-4 text-xs text-muted" : "mt-1 space-y-1 ps-3"}>
          {category.children.map((child) => (
            <li key={child.id}>
              <CategoryLink category={child} depth={depth + 1} />
            </li>
          ))}
        </ul>
      ) : null}
    </>
  );
}


