import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DataUnavailable } from "@/components/store/data-unavailable";
import { EmptyState } from "@/components/store/empty-state";
import { ProductView } from "@/components/store/product-view";
import type { Crumb } from "@/components/store/breadcrumbs";
import { loadStoreData, parseId, type LoadState } from "@/lib/catalog-load";
import { plainText } from "@/lib/format";
import { getCategoryBreadcrumb } from "@/lib/api/categories";
import { getProduct, getProductReviews, getRelatedProducts, listProducts } from "@/lib/api/products";
import type { Paginated, ProductCard, ProductDetail, ReviewItem } from "@yiti/shared";
import { normalizeLocale } from "@/lib/i18n/config";
import { canonicalFor, siteUrl } from "@/lib/seo";
import { StructuredData } from "@/components/store/structured-data";
import { productImageUrl } from "@/lib/images";
import { translator } from "@/lib/i18n/dictionaries";


const SECTION = "mx-auto w-full max-w-6xl px-4";

type ProductPageData = {
  product: ProductDetail;
  reviews: Paginated<ReviewItem>;
  breadcrumbs: Crumb[];
  related: ProductCard[];
};

type Props = { params: Promise<{ id: string; locale: string }> };

export async function generateMetadata({ params }: Pick<Props, "params">): Promise<Metadata> {
  const { id: rawId, locale } = await params;
  const t = translator(normalizeLocale(locale));
  const id = parseId(rawId);
  if (id === null) return { title: t("منتج غير موجود") };

  const state = await loadStoreData<ProductDetail>(
    "product:meta",
    async ({ languageId, lang }): Promise<LoadState<ProductDetail>> => {
      const product = await getProduct(id, { languageId, lang });
      return product ? { status: "ready", data: product } : { status: "empty" };
    },
  );

  if (state.status !== "ready") return { title: t("منتج") };

  const product = state.data;
  const description =
    plainText(product.meta.description || product.description, 160) ||
    `${product.name}`;

  return {
    title: product.meta.title || product.name,
    description,
    keywords: product.meta.keywords || undefined,
    alternates: { canonical: canonicalFor(normalizeLocale(locale), `/product/${id}`) },
    openGraph: { title: product.name, description, type: "website" },
  };
}

export default async function ProductPage({ params }: Props) {
  const { id: rawId, locale } = await params;
  const t = translator(normalizeLocale(locale));
  const id = parseId(rawId);
  if (id === null) notFound();

  const state = await loadStoreData<ProductPageData>("product", async ({ languageId, lang }) => {
    const product = await getProduct(id, { languageId, lang });
    if (!product) return { status: "empty" };

    const primaryCategory = product.categories[0];
    const [reviews, storeRelated, categoryTrail] = await Promise.all([
      getProductReviews(id, { perPage: 10 }),
      getRelatedProducts(id, { languageId, lang, limit: 8 }),
      primaryCategory
        ? getCategoryBreadcrumb(primaryCategory.id, { languageId, lang })
        : Promise.resolve([]),
    ]);

    // The old product page always fills its «المنتجات الجانبية» block, drawing
    // from the product's own category when the store has no related links set.
    let related = storeRelated;
    if (related.length === 0 && primaryCategory) {
      const siblings = await listProducts({
        languageId,
        lang,
        categoryId: primaryCategory.id,
        page: 1,
        perPage: 12,
        view: "grid",
      });
      related = siblings.items.filter((item) => item.id !== id).slice(0, 8);
    }

    const breadcrumbs: Crumb[] = [
      { label: t("الرئيسية"), href: "/" },
      ...categoryTrail.map((entry) => ({ label: entry.name, href: `/category/${entry.id}` })),
      { label: product.name },
    ];

    return { status: "ready", data: { product, reviews, breadcrumbs, related } };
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
        <DataUnavailable section={t("المنتج")} />
      </div>
    );
  }

  const { product, breadcrumbs } = state.data;
  const url = canonicalFor(normalizeLocale(locale), `/product/${product.id}`);
  const inStock = product.quantity > 0;
  return (
    <>
      <StructuredData
        data={{
          "@context": "https://schema.org",
          "@type": "Product",
          name: product.name,
          description: plainText(product.description, 400) || product.name,
          sku: product.sku ?? String(product.id),
          mpn: product.model ?? undefined,
          brand: product.manufacturer ? { "@type": "Brand", name: product.manufacturer.name } : undefined,
          image: product.images.length > 0
            ? product.images
                .map((image) => productImageUrl(image.url))
                .filter((url): url is string => url !== null)
                .map((url) => (url.startsWith("http") ? url : `${siteUrl()}${url}`))
            : undefined,
          offers: {
            "@type": "Offer",
            url,
            price: product.price.toFixed(3),
            priceCurrency: "OMR",
            availability: inStock ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
            seller: { "@type": "Organization", name: "يتي | Yiti", url: siteUrl() },
          },
        }}
      />
      <StructuredData
        data={{
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: breadcrumbs.map((crumb, index) => ({
            "@type": "ListItem",
            position: index + 1,
            name: crumb.label,
            item: crumb.href ? canonicalFor(normalizeLocale(locale), crumb.href) : url,
          })),
        }}
      />
      <ProductView
      product={state.data.product}
      reviews={state.data.reviews}
      breadcrumbs={state.data.breadcrumbs}
      related={state.data.related}
      />
    </>
  );
}
