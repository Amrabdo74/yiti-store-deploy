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
import { getCategoryTree } from "@/lib/api/categories";
import type { CategoryNode } from "@yiti/shared";

export const metadata: Metadata = { title: "Site Map" };

export default async function SitemapPage({ params }: { params: Promise<{ locale: string }> }) {
  const t = translator(normalizeLocale((await params).locale));
  const pages = INFO_PAGE_SLUGS.map((slug) => getInfoPage(slug)).filter(
    (page): page is NonNullable<typeof page> => page !== null,
  );

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:py-10">
      <Breadcrumbs items={[{ label: t("الرئيسية"), href: "/" }, { label: "Site Map" }]} />
      <h1 className="mt-5 text-2xl font-semibold text-ink sm:text-3xl">Site Map</h1>

      <div className="mt-8 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
        <section>
          <h2 className="text-sm font-semibold text-ink">{t("المتجر")}</h2>
          <ul className="mt-3 space-y-2 text-sm text-ink-soft">
            <li><LocaleLink href="/" className="hover:text-brand-800">{t("الرئيسية")}</LocaleLink></li>
            <li><LocaleLink href="/products" className="hover:text-brand-800">{t("كل المنتجات")}</LocaleLink></li>
            <li><LocaleLink href="/search" className="hover:text-brand-800">{t("البحث")}</LocaleLink></li>
            <li><LocaleLink href="/brands" className="hover:text-brand-800">Brands</LocaleLink></li>
          </ul>
        </section>

        <section>
          <h2 className="text-sm font-semibold text-ink">{t("الصفحات")}</h2>
          <ul className="mt-3 space-y-2 text-sm text-ink-soft">
            {pages.map((page) => (
              <li key={page.slug}>
                <LocaleLink href={`/${page.slug}`} className="hover:text-brand-800">{page.title}</LocaleLink>
              </li>
            ))}
            <li><LocaleLink href="/contact" className="hover:text-brand-800">Contact Us</LocaleLink></li>
            <li><LocaleLink href="/sitemap" className="hover:text-brand-800">Site Map</LocaleLink></li>
          </ul>
        </section>

        <section className="sm:col-span-2 lg:col-span-1">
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
      const tree = await getCategoryTree({ languageId, lang });
      return { status: "ready", data: tree };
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
    <ul className="mt-3 space-y-2 text-sm text-ink-soft">
      {state.data.map((category) => (
        <li key={category.id}>
          <CategoryLink category={category} />
        </li>
      ))}
    </ul>
  );
}

function CategoryLink({ category }: { category: CategoryNode }) {
  return (
    <>
      <LocaleLink href={`/category/${category.id}`} className="hover:text-brand-800">
        {category.name}
      </LocaleLink>
      {category.children.length > 0 ? (
        <ul className="mt-1.5 space-y-1.5 ps-4 text-xs text-muted">
          {category.children.slice(0, 8).map((child) => (
            <li key={child.id}>
              <LocaleLink href={`/category/${child.id}`} className="hover:text-brand-800">
                {child.name}
              </LocaleLink>
            </li>
          ))}
        </ul>
      ) : null}
    </>
  );
}
