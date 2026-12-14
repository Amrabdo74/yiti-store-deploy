import type { Metadata } from "next";
import { LocaleLink } from "@/lib/i18n/link";
import { notFound } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Breadcrumbs } from "@/components/store/breadcrumbs";
import { DataUnavailable } from "@/components/store/data-unavailable";
import { EmptyState } from "@/components/store/empty-state";
import { ProductResults } from "@/components/store/product-results";
import { SideProducts } from "@/components/store/side-products";
import { SafeImage } from "@/components/store/safe-image";
import { productImageUrl } from "@/lib/images";
import { catalogHref, parseCatalogParams, type SearchParamsInput } from "@/lib/catalog-params";
import { loadStoreData, parseId, type LoadState } from "@/lib/catalog-load";
import { plainText } from "@/lib/format";
import {
  getCategory,
  getCategoryBreadcrumb,
  getCategoryChildren,
} from "@/lib/api/categories";
import { listProductsWithFacets } from "@/lib/api/products";
import type { CategoryDetail, CategorySummary } from "@yiti/shared";
import { normalizeLocale } from "@/lib/i18n/config";
import { canonicalFor } from "@/lib/seo";
import { translator } from "@/lib/i18n/dictionaries";


const SECTION = "mx-auto w-full max-w-6xl px-4";

type CategoryPageData = {
  category: CategoryDetail;
  breadcrumb: CategorySummary[];
  children: CategorySummary[];
  listing: Awaited<ReturnType<typeof listProductsWithFacets>>;
  side: Awaited<ReturnType<typeof listProductsWithFacets>>;
};

type Props = {
  params: Promise<{ id: string; locale: string }>;
  searchParams: Promise<SearchParamsInput>;
};

export async function generateMetadata({ params }: Pick<Props, "params">): Promise<Metadata> {
  const { id: rawId, locale } = await params;
  const t = translator(normalizeLocale(locale));
  const id = parseId(rawId);
  if (id === null) return { title: t("قسم غير موجود") };

  const state = await loadStoreData<CategoryDetail>(
    "category:meta",
    async ({ languageId, lang }): Promise<LoadState<CategoryDetail>> => {
      const category = await getCategory(id, { languageId, lang });
      return category ? { status: "ready", data: category } : { status: "empty" };
    },
  );

  if (state.status !== "ready") return { title: t("قسم") };

  const description = plainText(state.data.meta.description || state.data.description, 160);
  return {
    title: state.data.meta.title || state.data.name,
    description: description || undefined,
    keywords: state.data.meta.keywords || undefined,
    alternates: { canonical: canonicalFor(normalizeLocale(locale), `/category/${id}`) },
  };
}

export default async function CategoryPage({ params, searchParams }: Props) {
  const { id: rawId, locale } = await params;
  const t = translator(normalizeLocale(locale));
  const id = parseId(rawId);
  if (id === null) notFound();

  const filters = parseCatalogParams(await searchParams);
  const pathname = `/category/${id}`;

  const state = await loadStoreData<CategoryPageData>("category", async ({ languageId, lang }) => {
    const category = await getCategory(id, { languageId, lang });
    if (!category) return { status: "empty" };

    const [breadcrumb, children, listing, side] = await Promise.all([
      getCategoryBreadcrumb(id, { languageId, lang }),
      getCategoryChildren(id, { languageId, lang }),
      listProductsWithFacets({
          lang,
        languageId,
        categoryId: id,
        page: filters.page,
        perPage: filters.perPage,
        view: filters.view,
        minPrice: filters.minPrice,
        maxPrice: filters.maxPrice,
        inStock: filters.inStock,
        manufacturerId: filters.brand,
        sort: filters.sort,
      }),
      // The old category page keeps a product column on each side of the grid
      // ("المنتجات الجانبية" on the right, "SIDE PRODUCTS MODULE" on the left),
      // filled from the same category. One extra read fills both.
      listProductsWithFacets({
        lang,
        languageId,
        categoryId: id,
        page: 1,
        perPage: 40,
        view: "grid",
      }),
    ]);

    return { status: "ready", data: { category, breadcrumb, children, listing, side } };
  });

  if (state.status === "empty") notFound();
  if (state.status === "no-language") {
    return (
      <div className={`${SECTION} py-16`}>
        <EmptyState
          title="مفيش لغة مفعّلة"
          description="جدول oc_language مفيهوش لغة بحالة مفعّلة، فلازم نحدد لغة المتجر الأول."
        />
      </div>
    );
  }
  if (state.status === "error") {
    return (
      <div className={`${SECTION} py-16`}>
        <DataUnavailable section={t("القسم")} />
      </div>
    );
  }

  const { category, breadcrumb, children, listing, side } = state.data;
  // The side columns carry products from the same category. Prefer ones the grid
  // is not already showing, but keep the columns filled when the category is
  // small enough that everything is on the first page.
  const offGrid = side.items.filter((item) => !listing.items.some((shown) => shown.id === item.id));
  const pool = offGrid.length >= 4 ? offGrid : side.items;
  const sideLeft = pool.slice(0, 3);
  const sideRight = pool.slice(3, 8);
  const trail = [
    { label: t("الرئيسية"), href: "/" },
    ...breadcrumb
      .filter((entry) => entry.id !== category.id)
      .map((entry) => ({ label: entry.name, href: `/category/${entry.id}` })),
    { label: category.name },
  ];

  return (
    <div className={`${SECTION} py-6 sm:py-10`}>
      <Breadcrumbs label={t("مسار التصفح")} items={trail} />

      <header className="mt-5 space-y-3 border-b border-line pb-6">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-semibold text-ink sm:text-3xl">{category.name}</h1>
          <Badge tone="neutral">{listing.total.toLocaleString("en-OM")} {t("منتج")}</Badge>
        </div>
        {category.description ? (
          <p className="max-w-2xl text-sm leading-7 text-muted">
            {plainText(category.description, 320)}
          </p>
        ) : null}

        {/* The old category page puts the child categories above the products as
            tiles with their own pictures, so a shopper narrows down before
            scrolling the grid. A category with no children goes straight to the
            grid. */}
        {children.length > 0 ? (
          <ul className="grid grid-cols-2 gap-2 pt-2 sm:grid-cols-3 lg:grid-cols-5">
            {children.map((child) => (
              <li key={child.id}>
                <LocaleLink
                  href={catalogHref(`/category/${child.id}`, filters)}
                  className="group flex h-full flex-col items-center gap-2 border border-line bg-surface p-2 text-center transition-colors hover:border-line-strong"
                >
                  <span className="block aspect-square w-full overflow-hidden bg-canvas">
                    <SafeImage
                      src={productImageUrl(child.image ?? null)}
                      className="h-full w-full object-contain transition-transform duration-300 group-hover:scale-105"
                    />
                  </span>
                  <span className="line-clamp-2 flex min-h-8 items-start justify-center text-xs font-medium leading-4 text-ink-soft group-hover:text-brand-800">
                    {child.name}
                  </span>
                </LocaleLink>
              </li>
            ))}
          </ul>
        ) : null}
      </header>

      <div className="mt-8 grid gap-6 lg:grid-cols-[190px_minmax(0,1fr)_190px]">
        <SideProducts
          title={t("المنتجات الجانبية")}
          products={sideLeft}
          locale={locale}
          href={catalogHref(`/category/${id}`, { ...filters, sort: "rating-desc" })}
        />
        <div className="min-w-0">
        <ProductResults
          t={t}
          locale={locale}
          pathname={pathname}
          filters={filters}
          result={listing}
          showFilters={false}
          emptyTitle={t("مفيش منتجات في القسم ده")}
          emptyDescription={t("مفيش منتجات مفعّلة مطابقة للفلاتر الحالية. جرّب تشيل الفلاتر أو تختار قسم تاني.")}
        />
        </div>
        <SideProducts title="SIDE PRODUCTS MODULE" products={sideRight} locale={locale} />
      </div>
    </div>
  );
}
