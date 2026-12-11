import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DataUnavailable } from "@/components/store/data-unavailable";
import { EmptyState } from "@/components/store/empty-state";
import { ProductView } from "@/components/store/product-view";
import type { Crumb } from "@/components/store/breadcrumbs";
import { loadStoreData, parseId, type LoadState } from "@/lib/catalog-load";
import { plainText } from "@/lib/format";
import { getCategoryBreadcrumb } from "@/lib/api/categories";
import { getProduct, getProductReviews } from "@/lib/api/products";
import type { Paginated, ProductDetail, ReviewItem } from "@yiti/shared";

const SECTION = "mx-auto w-full max-w-6xl px-4";

type ProductPageData = {
  product: ProductDetail;
  reviews: Paginated<ReviewItem>;
  breadcrumbs: Crumb[];
};

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const id = parseId((await params).id);
  if (id === null) return { title: "منتج غير موجود" };

  const state = await loadStoreData<ProductDetail>(
    "product:meta",
    async ({ languageId, lang }): Promise<LoadState<ProductDetail>> => {
      const product = await getProduct(id, { languageId, lang });
      return product ? { status: "ready", data: product } : { status: "empty" };
    },
  );

  if (state.status !== "ready") return { title: "منتج" };

  const product = state.data;
  const description =
    plainText(product.meta.description || product.description, 160) ||
    `اشترِ ${product.name} من يتي ستور.`;

  return {
    title: product.meta.title || product.name,
    description,
    keywords: product.meta.keywords || undefined,
    openGraph: { title: product.name, description, type: "website" },
  };
}

export default async function ProductPage({ params }: Props) {
  const id = parseId((await params).id);
  if (id === null) notFound();

  const state = await loadStoreData<ProductPageData>("product", async ({ languageId, lang }) => {
    const product = await getProduct(id, { languageId, lang });
    if (!product) return { status: "empty" };

    const primaryCategory = product.categories[0];
    const [reviews, categoryTrail] = await Promise.all([
      getProductReviews(id, { perPage: 10 }),
      primaryCategory
        ? getCategoryBreadcrumb(primaryCategory.id, { languageId })
        : Promise.resolve([]),
    ]);

    const breadcrumbs: Crumb[] = [
      { label: "الرئيسية", href: "/" },
      ...categoryTrail.map((entry) => ({ label: entry.name, href: `/category/${entry.id}` })),
      { label: product.name },
    ];

    return { status: "ready", data: { product, reviews, breadcrumbs } };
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
        <DataUnavailable section="المنتج" />
      </div>
    );
  }

  return (
    <ProductView
      product={state.data.product}
      reviews={state.data.reviews}
      breadcrumbs={state.data.breadcrumbs}
    />
  );
}
