import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { CategoryStrip } from "@/components/store/category-strip";
import { DataUnavailable } from "@/components/store/data-unavailable";
import { EmptyState } from "@/components/store/empty-state";
import { HeroSlider } from "@/components/store/hero-slider";
import { ProductGrid, ProductGridSkeleton } from "@/components/store/product-grid";
import { homeCategoryTiles, homeSlides } from "@/content/home";
import { loadStoreData } from "@/lib/catalog-load";
import { findCategoryIdsByNames } from "@/lib/queries/categories";
import { listProducts } from "@/lib/queries/products";
import type { ProductCard } from "@/lib/queries/types";

const SECTION = "mx-auto w-full max-w-6xl px-4";

/**
 * Home page.
 *
 * Every block is the old store's own content: its slider images, its category
 * tiles, and the sections it shows by name ("Coffee machines", "New"). No copy
 * is written here. The customer-testimonials block of the old page is left out
 * because its text could not be captured; it is recorded as missing.
 */
export default function HomePage() {
  return (
    <>
      <HeroSlider slides={homeSlides} />

      <section className={`${SECTION} pt-10`}>
        <Suspense fallback={<CategoryStripSkeleton />}>
          <CategoryTilesSection />
        </Suspense>
      </section>

      <section id="coffee" className={`${SECTION} scroll-mt-20 pt-12`}>
        <SectionTitle title="Coffee machines" />
        <div className="mt-5">
          <Suspense fallback={<ProductGridSkeleton count={4} />}>
            <ProductsSection section="coffee" heading="Coffee machines" limit={4} />
          </Suspense>
        </div>
      </section>

      <section id="new" className={`${SECTION} scroll-mt-20 pt-12`}>
        <SectionTitle title="New" />
        <div className="mt-5">
          <Suspense fallback={<ProductGridSkeleton count={8} />}>
            <NewProductsSection />
          </Suspense>
        </div>
      </section>
    </>
  );
}

function SectionTitle({ title }: { title: string }) {
  return (
    <div className="flex items-end justify-between gap-4 border-b border-line pb-3">
      <h2 className="text-xl font-semibold text-ink sm:text-2xl">{title}</h2>
    </div>
  );
}

async function CategoryTilesSection() {
  const state = await loadStoreData<string[]>("home:category-names", async ({ languageId }) => {
    const ids = await findCategoryIdsByNames(
      homeCategoryTiles.map((tile) => tile.name),
      { languageId },
    );
    // The href is resolved on the server so the tiles never link to a dead id.
    return {
      status: "ready",
      data: homeCategoryTiles.map((tile) => {
        const id = ids.get(tile.name.toLowerCase());
        return id ? `/category/${id}` : `/search?q=${encodeURIComponent(tile.name)}`;
      }),
    };
  });

  const hrefs = state.status === "ready" ? state.data : null;

  return (
    <CategoryStrip
      tiles={homeCategoryTiles}
      hrefFor={(name) => {
        const index = homeCategoryTiles.findIndex((tile) => tile.name === name);
        return hrefs?.[index] ?? `/search?q=${encodeURIComponent(name)}`;
      }}
    />
  );
}

async function ProductsSection({
  heading,
  limit,
}: {
  section: string;
  heading: string;
  limit: number;
}) {
  const state = await loadStoreData<ProductCard[]>("home:coffee", async ({ languageId }) => {
    const ids = await findCategoryIdsByNames([heading], { languageId });
    const categoryId = ids.get(heading.toLowerCase());
    if (!categoryId) return { status: "empty" };

    const { items } = await listProducts({ languageId, categoryId, perPage: limit, sort: "newest" });
    return items.length > 0 ? { status: "ready", data: items } : { status: "empty" };
  });

  if (state.status === "error" || state.status === "no-language") {
    return <DataUnavailable section={heading} />;
  }
  if (state.status === "empty") {
    return (
      <EmptyState
        title={`مفيش منتجات في "${heading}"`}
        description="مفيش قسم بالاسم ده في الداتابيز، أو مفيش منتجات منشورة فيه."
      />
    );
  }
  return <ProductGrid products={state.data} />;
}

async function NewProductsSection() {
  const state = await loadStoreData<ProductCard[]>("home:new", async ({ languageId }) => {
    const { items } = await listProducts({ languageId, perPage: 8, sort: "newest" });
    return items.length > 0 ? { status: "ready", data: items } : { status: "empty" };
  });

  if (state.status === "error" || state.status === "no-language") {
    return <DataUnavailable section="المنتجات" />;
  }
  if (state.status === "empty") {
    return <EmptyState title="مفيش منتجات منشورة" description="المتجر مفيهوش منتجات مفعّلة لحد الآن." />;
  }
  return <ProductGrid products={state.data} />;
}

function CategoryStripSkeleton() {
  return (
    <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
      {Array.from({ length: 6 }, (_, index) => (
        <Skeleton key={index} className="aspect-[3/4] rounded-[var(--radius-card)]" />
      ))}
    </div>
  );
}
