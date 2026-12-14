import { Suspense } from "react";
import { LocaleLink } from "@/lib/i18n/link";
import { normalizeLocale } from "@/lib/i18n/config";
import { translator, type Translate } from "@/lib/i18n/dictionaries";
import { Skeleton } from "@/components/ui/skeleton";
import { CategoryStrip } from "@/components/store/category-strip";
import { DataUnavailable } from "@/components/store/data-unavailable";
import { EmptyState } from "@/components/store/empty-state";
import { HomeCategoryStrip } from "@/components/store/home-category-strip";
import { HomeBlog } from "@/components/store/home-blog";
import { Testimonials } from "@/components/store/testimonials";
import { HomeHero } from "@/components/store/home-hero";
import { ProductCarousel } from "@/components/store/product-carousel";
import { OffersTabs, type OfferTab } from "@/components/store/offers-tabs";
import { ProductGrid, ProductGridSkeleton } from "@/components/store/product-grid";
import { homeBannersFor, homeSlidesFor } from "@/content/home";
import { getTopLevelCategories, type TopCategory } from "@/lib/api/categories";
import { listProducts } from "@/lib/api/products";
import { loadStoreData } from "@/lib/catalog-load";
import type { ProductCard } from "@yiti/shared";
import type { Metadata } from "next";
import { canonicalFor } from "@/lib/seo";

const SECTION = "mx-auto w-full max-w-6xl px-4";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const locale = normalizeLocale((await params).locale);
  return { alternates: { canonical: canonicalFor(locale, "/") } };
}

/**
 * Home page.
 *
 * Every block reads the live catalogue: the slider images are the old store's
 * own, the tiles and row headings are the categories the API returns, and the
 * products are the products it returns. Nothing is written here.
 *
 * Two numbers are configuration, because the choice is still open:
 *   NEXT_PUBLIC_HOME_TILE_LIMIT  tiles to show (0 = every top-level category)
 *   NEXT_PUBLIC_HOME_ROW_COUNT   product rows under the tiles
 */
function envCount(name: string, fallback: number): number {
  const raw = process.env[name]?.trim();
  if (!raw) return fallback;
  const value = Number(raw);
  return Number.isInteger(value) && value >= 0 ? value : fallback;
}

const TILE_LIMIT = envCount("NEXT_PUBLIC_HOME_TILE_LIMIT", 24);
const ROW_COUNT = envCount("NEXT_PUBLIC_HOME_ROW_COUNT", 4);
const ROW_SIZE = 8;
/** How many category listings are in flight at once. */
const ROW_CONCURRENCY = 3;
/** How many categories are tried before the row count is reached. */
const ROW_CANDIDATES = 10;

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const locale = normalizeLocale((await params).locale);
  const t = translator(locale);
  return (
    <>
      <HomeHero slides={homeSlidesFor(locale)} banners={homeBannersFor(locale)} />

      {/* The old home prints the tiles straight under the slider, with no heading
          and no «كل المنتجات» link beside them. */}
      <section id="categories" className={`${SECTION} scroll-mt-20 pt-10`}>
        <div className="mt-0">
          <Suspense fallback={<CategoryStripSkeleton />}>
            <HomeCategoryStrip locale={locale} />
          </Suspense>
        </div>
      </section>

      <Suspense fallback={null}>
        <CatalogCount t={t} />
      </Suspense>

      <Suspense fallback={<RowsSkeleton />}>
        <CategoryRows t={t} locale={locale} />
      </Suspense>

      <Suspense fallback={<ProductGridSkeleton count={4} />}>
        <OffersSection t={t} locale={locale} />
      </Suspense>


      <Suspense fallback={null}>
        <HomeBlog t={t} />
      </Suspense>

      {/* The old home prints the customer reviews after the blog row. */}
      <Testimonials t={t} />

      {/* The carousel prints its own «جديد» heading; a wrapper heading above
          it printed the same words twice. */}
      <section id="new-products" className={`${SECTION} scroll-mt-20 pt-12`}>
        <Suspense fallback={<ProductGridSkeleton count={8} />}>
          <NewProductsSection t={t} locale={locale} />
        </Suspense>
      </section>
    </>
  );
}

/**
 * Two categories the old store put in a tabbed row on its home page: the
 * coffee machines and the discounts shelf. Both come from the catalogue, and
 * an empty tab is dropped rather than shown blank.
 */
const OFFER_TABS: { id: number; label: string }[] = [
  { id: 347, label: "الات القهوة" },
  { id: 332, label: "العروض والخصومات" },
];

async function OffersSection({ t, locale }: { t: Translate; locale: string }) {
  const state = await loadStoreData<OfferTab[]>("home:offers", async ({ languageId, lang }) => {
    const tabs: OfferTab[] = [];
    for (const tab of OFFER_TABS) {
      const { items } = await listProducts({
        lang,
        languageId,
        categoryId: tab.id,
        perPage: 12,
        sort: "newest",
      });
      if (items.length > 0) tabs.push({ key: String(tab.id), label: t(tab.label), products: items });
    }
    return tabs.length > 0 ? { status: "ready", data: tabs } : { status: "empty" };
  });

  if (state.status !== "ready") return null;
  // Two rows in the old store's order, each its own carousel.
  return (
    <>
      {state.data.map((tab) => (
        <ProductCarousel
          key={tab.key}
          title={tab.label}
          href={`/category/${tab.key}`}
          products={tab.products}
          locale={locale}
        />
      ))}
    </>
  );
}

function SectionTitle({
  title,
  href,
  linkLabel,
}: {
  title: string;
  href?: string;
  linkLabel?: string;
}) {
  return (
    <div className="flex items-end justify-between gap-4 border-b border-line pb-3">
      <h2 className="text-xl font-semibold text-ink sm:text-2xl">{title}</h2>
      {href && linkLabel ? (
        <LocaleLink href={href} className="shrink-0 text-sm font-medium text-brand-700 hover:text-brand-900">
          {linkLabel}
        </LocaleLink>
      ) : null}
    </div>
  );
}

async function CategoryTilesSection({ t }: { t: Translate }) {
  const state = await loadStoreData<TopCategory[]>("home:categories", async ({ languageId, lang }) => {
    const categories = await getTopLevelCategories(languageId, lang);
    return categories.length > 0 ? { status: "ready", data: categories } : { status: "empty" };
  });

  if (state.status === "error" || state.status === "no-language") {
    return <DataUnavailable section={t("الأقسام")} />;
  }
  if (state.status === "empty") {
    return <EmptyState title={t("مفيش أقسام")} description={t("الداتابيز مفيهاش أقسام منشورة لحد الآن.")} />;
  }

  return <CategoryStrip categories={state.data} limit={TILE_LIMIT} />;
}

/**
 * The catalogue's real size, from the API's own total.
 *
 * The rows only show what is attached to a category, and a third of this
 * catalogue is not attached to any, so the page states the number instead of
 * letting the rows imply it.
 */
async function CatalogCount({ t }: { t: Translate }) {
  const state = await loadStoreData<number>("home:count", async ({ languageId, lang }) => {
    const { total } = await listProducts({
          lang, languageId, perPage: 1 });
    return total > 0 ? { status: "ready", data: total } : { status: "empty" };
  });

  if (state.status !== "ready") return null;

  return (
    <p className={`${SECTION} mt-4 text-xs text-muted`}>
      <span className="font-medium text-ink-soft">{state.data.toLocaleString("en-US")}</span>{" "}
      {t("منتج في المتجر")}
    </p>
  );
}

type CategoryRow = { category: TopCategory; products: ProductCard[] };

async function CategoryRows({ t, locale }: { t: Translate; locale: string }) {
  const state = await loadStoreData<CategoryRow[]>("home:rows", async ({ languageId, lang }) => {
    const all = await getTopLevelCategories(languageId, lang);
    if (all.length === 0) return { status: "empty" };

    // The rows show the categories that actually hold products, biggest first.
    // If the counts endpoint is unavailable the API order is used instead; each
    // row still hides itself when its category turns out to have no products.
    const counted = all.filter((category) => category.count > 0);
    const categories = (counted.length > 0 ? counted.sort((a, b) => b.count - a.count) : all).slice(
      0,
      ROW_CANDIDATES,
    );

    // One request per candidate category, a few at a time: the API is one
    // process against one database, and a burst of ten parallel listings is
    // what pushes its pool over the edge. Rows are kept only when they have
    // products, so the page never shows an empty row.
    const loaded: CategoryRow[] = [];
    for (let index = 0; index < categories.length; index += ROW_CONCURRENCY) {
      const batch = categories.slice(index, index + ROW_CONCURRENCY);
      const results = await Promise.all(
        batch.map(async (category) => {
          const { items } = await listProducts({
          lang,
            languageId,
            categoryId: category.id,
            perPage: ROW_SIZE,
            sort: "newest",
          });
          return { category, products: items };
        }),
      );
      loaded.push(...results);
      if (loaded.filter((row) => row.products.length > 0).length >= ROW_COUNT) break;
    }

    const rows = loaded.filter((row) => row.products.length > 0).slice(0, ROW_COUNT);
    return rows.length > 0 ? { status: "ready", data: rows } : { status: "empty" };
  });

  if (state.status === "error" || state.status === "no-language") {
    return (
      <section className={`${SECTION} pt-12`}>
        <DataUnavailable section={t("المنتجات")} />
      </section>
    );
  }
  if (state.status === "empty") {
    return (
      <section className={`${SECTION} pt-12`}>
        <EmptyState
          title={t("مفيش منتجات في الأقسام")}
          description={t("الأقسام موجودة لكن مفيهاش منتجات منشورة لحد الآن.")}
        />
      </section>
    );
  }

  return (
    <>
      {/* The old home shows its categories in one tabbed block, not a stack of
          rows: the tab strip swaps the products in place. */}
      <OffersTabs
        tabs={state.data.map((row) => ({
          key: String(row.category.id),
          label: row.category.name,
          products: row.products,
        }))}
        locale={locale}
      />
    </>
  );
}

async function NewProductsSection({ t, locale }: { t: Translate; locale: string }) {
  const state = await loadStoreData<ProductCard[]>("home:new", async ({ languageId, lang }) => {
    const { items } = await listProducts({
          lang, languageId, perPage: 8, sort: "newest" });
    return items.length > 0 ? { status: "ready", data: items } : { status: "empty" };
  });

  if (state.status === "error" || state.status === "no-language") {
    return <DataUnavailable section={t("المنتجات")} />;
  }
  if (state.status === "empty") {
    return <EmptyState title={t("مفيش منتجات منشورة")} description={t("المتجر مفيهوش منتجات مفعّلة لحد الآن.")} />;
  }
  return (
    <ProductCarousel
      title={t("جديد")}
      href="/products?sort=newest"
      products={state.data}
      locale={locale}
    />
  );
}

function CategoryStripSkeleton() {
  return (
    <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6">
      {Array.from({ length: 6 }, (_, index) => (
        <Skeleton key={index} className="aspect-square rounded-[var(--radius-card)]" />
      ))}
    </div>
  );
}

function RowsSkeleton() {
  return (
    <>
      {[0, 1].map((row) => (
        <section key={row} className={`${SECTION} pt-12`}>
          <Skeleton className="h-6 w-40" />
          <div className="mt-5">
            <ProductGridSkeleton count={4} />
          </div>
        </section>
      ))}
    </>
  );
}
