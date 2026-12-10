import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { Badge } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { CategoryTile } from "@/components/store/category-tile";
import { DataUnavailable } from "@/components/store/data-unavailable";
import { EmptyState } from "@/components/store/empty-state";
import { ProductGrid, ProductGridSkeleton } from "@/components/store/product-grid";
import { SectionHeader } from "@/components/store/section-header";
import { getCategoryTree } from "@/lib/queries/categories";
import { getDefaultLanguage } from "@/lib/queries/languages";
import { listProducts } from "@/lib/queries/products";
import type { CategoryNode, ProductCard } from "@/lib/queries/types";
import { siteConfig } from "@/lib/site";

const SECTION = "mx-auto w-full max-w-6xl px-4";

export default function HomePage() {
  return (
    <>
      <Hero />

      <section id="categories" className={`${SECTION} scroll-mt-20 pt-14`}>
        <SectionHeader
          title="الأقسام"
          description="كل أقسام المتجر كما هي في الداتابيز، رئيسية وفرعية."
        />
        <div className="mt-6">
          <Suspense fallback={<CategoryGridSkeleton />}>
            <CategoriesSection />
          </Suspense>
        </div>
      </section>

      <section id="new-products" className={`${SECTION} scroll-mt-20 pt-14`}>
        <SectionHeader
          title="وصل حديثًا"
          description="أحدث المنتجات المضافة للمتجر."
          action={{ label: "كل المنتجات", href: "/products" }}
        />
        <div className="mt-6">
          <Suspense fallback={<ProductGridSkeleton />}>
            <NewProductsSection />
          </Suspense>
        </div>
      </section>
    </>
  );
}

function Hero() {
  return (
    <section className="border-b border-line bg-surface">
      <div className="mx-auto grid w-full max-w-6xl items-center gap-10 px-4 py-14 sm:py-20 lg:grid-cols-[1.05fr_0.95fr]">
        <div className="space-y-6">
          <Badge tone="brand">نسخة جديدة قيد الإنشاء</Badge>
          <h1 className="text-3xl font-semibold leading-tight text-ink sm:text-4xl">
            {siteConfig.name} — تجربة تسوّق أهدى
          </h1>
          <p className="max-w-xl text-sm leading-7 text-ink-soft sm:text-base">
            نفس المتجر ونفس المنتجات، مبنية من الأول على Next.js: تصفح أسرع، صفحات أوضح، وتجربة
            مريحة على الموبايل. الأسعار بالريال العماني.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <Link href="/#categories" className={buttonClasses({ size: "lg" })}>
              تصفّح الأقسام
            </Link>
            <Link
              href="/#new-products"
              className={buttonClasses({ size: "lg", variant: "outline" })}
            >
              وصل حديثًا
            </Link>
          </div>
        </div>

        <div className="relative overflow-hidden rounded-[var(--radius-card)] border border-line bg-gradient-to-br from-brand-800 via-brand-700 to-brand-900 p-8 text-white">
          <span className="absolute -left-10 -top-10 h-40 w-40 rounded-full bg-white/5" />
          <span className="absolute -bottom-16 -right-6 h-52 w-52 rounded-full bg-white/5" />
          <div className="relative space-y-4">
            <p className="text-sm text-white/70">{siteConfig.nameEn}</p>
            <p className="text-2xl font-semibold leading-snug">
              كتالوج المتجر، الأقسام، والبحث — كلها هتشتغل على البيانات الحقيقية.
            </p>
            <p className="text-xs leading-6 text-white/60">
              العملة {siteConfig.currency} · واجهة عربية RTL · متوافقة مع الموبايل
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

type SectionState<T> =
  | { status: "ready"; data: T }
  | { status: "empty" }
  | { status: "no-language" }
  | { status: "error" };

/**
 * Data loading is kept out of the components so the JSX is never built inside
 * a try/catch: the loader returns a state and the component decides what to
 * render.
 */
async function loadCategories(): Promise<SectionState<CategoryNode[]>> {
  // Store data is per-request: never bake a build-time snapshot into the page.
  await connection();
  try {
    const language = await getDefaultLanguage();
    if (!language) return { status: "no-language" };
    const tree = await getCategoryTree({ languageId: language.id });
    if (tree.length === 0) return { status: "empty" };
    return { status: "ready", data: tree };
  } catch (error) {
    console.error("[home] categories failed", error);
    return { status: "error" };
  }
}

async function loadNewProducts(): Promise<SectionState<ProductCard[]>> {
  await connection();
  try {
    const language = await getDefaultLanguage();
    if (!language) return { status: "no-language" };
    const { items } = await listProducts({ languageId: language.id, perPage: 8, sort: "newest" });
    if (items.length === 0) return { status: "empty" };
    return { status: "ready", data: items };
  } catch (error) {
    console.error("[home] products failed", error);
    return { status: "error" };
  }
}

async function CategoriesSection() {
  const state = await loadCategories();

  if (state.status === "no-language") {
    return (
      <EmptyState
        title="مفيش لغة مفعّلة"
        description="جدول oc_language مفيهوش لغة بحالة مفعّلة، فلازم نحدد لغة المتجر الأول."
      />
    );
  }
  if (state.status === "empty") {
    return (
      <EmptyState
        title="مفيش أقسام ظاهرة"
        description="مفيش أقسام مفعّلة باللغة الحالية في الداتابيز."
      />
    );
  }
  if (state.status === "error") return <DataUnavailable section="الأقسام" />;

  return (
    <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
      {state.data.slice(0, 8).map((category) => (
        <CategoryTile key={category.id} category={category} />
      ))}
    </div>
  );
}

async function NewProductsSection() {
  const state = await loadNewProducts();

  if (state.status === "no-language" || state.status === "error") {
    return <DataUnavailable section="المنتجات" />;
  }
  if (state.status === "empty") {
    return (
      <EmptyState
        title="مفيش منتجات منشورة"
        description="مفيش منتجات مفعّلة ومربوطة بالمتجر في الداتابيز لحد الآن."
      />
    );
  }

  return <ProductGrid products={state.data} />;
}

function CategoryGridSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
      {Array.from({ length: 8 }, (_, index) => (
        <Skeleton key={index} className="aspect-[4/3] rounded-[var(--radius-card)]" />
      ))}
    </div>
  );
}
