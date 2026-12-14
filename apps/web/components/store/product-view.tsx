import { LocaleLink } from "@/lib/i18n/link";
import { Price } from "./price";
import { Badge } from "@/components/ui/badge";
import { formatDate, plainText  } from "@/lib/format";
import { sanitizeDescription } from "@/lib/sanitize";
import type { Paginated, ProductCard as ProductCardData, ProductDetail, ReviewItem } from "@yiti/shared";
import { AddToCart } from "./add-to-cart";
import { ProductSaveActions } from "./save-buttons";
import { Breadcrumbs, type Crumb } from "./breadcrumbs";
import { ProductGallery } from "./product-gallery";
import { ProductGrid } from "./product-grid";
import { ProductTabs } from "./product-tabs";
import { ProductShare } from "./product-share";
import { ReviewForm } from "./review-form";
import { RatingStars } from "./rating-stars";

const SECTION = "mx-auto w-full max-w-6xl px-4";

/**
 * The product screen, presentational only: the page loads the data and this
 * component decides the layout. Nothing here talks to the database.
 */
import { getLocale, getT } from "@/lib/i18n/server";

export async function ProductView({
  product,
  reviews,
  breadcrumbs,
  related = [],
}: {
  product: ProductDetail;
  reviews: Paginated<ReviewItem>;
  breadcrumbs: Crumb[];
  /** The store's own related products, in its own order. */
  related?: ProductCardData[];
}) {
  const t = await getT();
  const locale = await getLocale();
  const now = new Date();
  const special = product.specials.find(
    (entry) => !entry.dateEnd || new Date(entry.dateEnd) > now,
  );
  const price = special ? special.price : product.price;
  const hasDiscount = special !== undefined && special.price < product.price;
  const discountPercent = hasDiscount
    ? Math.round(((product.price - price) / product.price) * 100)
    : 0;

  const images = [product.image, ...product.images.map((image) => image.url)].filter(
    (image): image is string => Boolean(image),
  );

  return (
    <div className={`${SECTION} py-6 sm:py-10`}>
      <Breadcrumbs items={breadcrumbs} />

      <div className="mt-6 grid gap-8 lg:grid-cols-2 lg:gap-12">
        <div className="min-w-0">
          <ProductGallery name={product.name} images={images} />
        </div>

        <div className="min-w-0 space-y-6">
          <div className="space-y-3">
            {product.manufacturer ? (
              <Badge tone="muted" className="w-fit">
                {product.manufacturer.name}
              </Badge>
            ) : null}
            <h1 className="text-2xl font-semibold leading-snug text-ink sm:text-3xl">
              {product.name}
            </h1>
            <div className="flex flex-wrap items-center gap-3 text-xs text-muted">
              {reviews.total > 0 ? (
                <LocaleLink href="#reviews" className="underline-offset-4 hover:text-ink hover:underline">
                  {reviews.total} {t("تقييم")}
                </LocaleLink>
              ) : (
                <span>{t("مفيش تقييمات لسه")}</span>
              )}
              {product.model ? <span>{t("كود المنتج:")} {product.model}</span> : null}
              {product.sku ? <span>SKU: {product.sku}</span> : null}
            </div>
          </div>

          <div className="flex flex-wrap items-end gap-3 border-y border-line py-5">
            <p className="text-2xl font-semibold text-brand-800"><Price value={price} locale={locale} /></p>
            {hasDiscount ? (
              <>
                <p className="text-sm text-muted line-through"><Price value={product.price} locale={locale} /></p>
                <Badge tone="accent">{t("خصم")} {discountPercent}%</Badge>
              </>
            ) : null}
            <span className="ms-auto">
              {product.inStock ? (
                <Badge tone="brand">{t("متوفر")}</Badge>
              ) : (
                <Badge tone="muted">{t("غير متوفر حاليًا")}</Badge>
              )}
            </span>
          </div>

          <ProductSaveActions productId={product.id} />

          <AddToCart
            product={{
              id: product.id,
              name: product.name,
              image: product.image,
              model: product.model,
              price,
              inStock: product.inStock,
            }}
          />

          <div className="pt-1">
            <ProductShare title={product.name} />
          </div>

          {product.options.length > 0 ? (
            <div className="space-y-4">
              <h2 className="text-sm font-semibold text-ink">{t("الخيارات المتاحة")}</h2>
              {product.options.map((option) => (
                <div key={option.id} className="space-y-2">
                  <p className="text-xs text-muted">
                    {option.name}
                    {option.required ? <span className="text-accent-600"> · {t("مطلوب")}</span> : null}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {option.values.map((value) => (
                      <span
                        key={value.id}
                        className="inline-flex items-center gap-1.5 rounded-[var(--radius-control)] border border-line-strong bg-surface px-3 py-1.5 text-sm text-ink-soft"
                      >
                        {value.name}
                        {value.priceDelta > 0 ? (
                          <span className="text-xs text-muted">
                            {value.pricePrefix === "-" ? "-" : "+"}
                            <Price value={value.priceDelta} locale={locale} />
                          </span>
                        ) : null}
                        {value.quantity <= 0 ? (
                          <span className="text-[11px] text-muted">{t("(خلص)")}</span>
                        ) : null}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          ) : null}

          {product.discounts.length > 0 ? (
            <div className="space-y-2">
              <h2 className="text-sm font-semibold text-ink">{t("خصومات الكمية")}</h2>
              <ul className="divide-y divide-line overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface text-sm">
                {product.discounts.map((discount) => (
                  <li key={discount.quantity} className="flex items-center justify-between px-4 py-2.5">
                    <span className="text-ink-soft">
                      {discount.quantity} {t("قطعة أو أكثر")}
                    </span>
                    <span className="font-medium text-brand-800"><Price value={discount.price} locale={locale} /></span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {product.categories.length > 0 ? (
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
              <span>{t("الأقسام:")}</span>
              {product.categories.map((category) => (
                <LocaleLink
                  key={category.id}
                  href={`/category/${category.id}`}
                  className="rounded-full border border-line px-2.5 py-0.5 text-ink-soft transition-colors hover:border-line-strong hover:text-brand-800"
                >
                  {category.name}
                </LocaleLink>
              ))}
            </div>
          ) : null}
        </div>
      </div>

      {/* The old product page puts the description, the specification table and
          the reviews in two tabs under the buy box: «وصف المنتج» and «التعليقات». */}
      <ProductTabs
        descriptionLabel={t("وصف المنتج")}
        reviewsLabel={t("التعليقات")}
        reviewsCount={reviews.total}
        description={
          <div className="space-y-8">
            {product.description ? (
              <div
                className="rich-text max-w-3xl text-sm leading-7 text-ink-soft"
                // Seller-authored HTML, sanitised in lib/sanitize.ts before it gets here.
                dangerouslySetInnerHTML={{ __html: sanitizeDescription(product.description) }}
              />
            ) : null}
            {product.attributes.length > 0 ? (
              <div className="grid gap-6 sm:grid-cols-2">
                {product.attributes.map((group) => (
                  <div key={group.groupId} className="overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface">
                    {group.groupName ? (
                      <p className="border-b border-line bg-canvas px-4 py-2.5 text-xs font-semibold text-ink-soft">
                        {group.groupName}
                      </p>
                    ) : null}
                    <dl className="divide-y divide-line text-sm">
                      {group.attributes.map((attribute) => (
                        <div key={attribute.name} className="flex gap-3 px-4 py-2.5">
                          <dt className="w-1/2 shrink-0 text-muted">{attribute.name}</dt>
                          <dd className="text-ink-soft">{attribute.value}</dd>
                        </div>
                      ))}
                    </dl>
                  </div>
                ))}
              </div>
            ) : null}
            {!product.description && product.attributes.length === 0 ? (
              <p className="text-sm text-muted">{t("مفيش وصف للمنتج ده لحد الآن.")}</p>
            ) : null}
          </div>
        }
        reviews={
          <div id="reviews" className="scroll-mt-24">
            {reviews.items.length === 0 ? (
              <p className="text-sm text-muted">{t("مفيش تقييمات معتمدة على المنتج ده لحد الآن.")}</p>
            ) : (
              <ul className="space-y-4">
                {reviews.items.map((review) => (
                  <li key={review.id} className="rounded-[var(--radius-card)] border border-line bg-surface p-4">
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="text-sm font-medium text-ink">{review.author}</span>
                      <RatingStars rating={review.rating} />
                      <span className="text-xs text-muted">{formatDate(review.createdAt)}</span>
                    </div>
                    <p className="mt-2 text-sm leading-6 text-ink-soft">{plainText(review.text, 600)}</p>
                  </li>
                ))}
              </ul>
            )}
            <ReviewForm productId={product.id} locale={locale} />
          </div>
        }
      />

      {related.length > 0 ? (
        <section className="mt-12 border-t border-line pt-8">
          <h2 className="mb-6 text-lg font-semibold text-ink">{t("المنتجات الجانبية")}</h2>
          <ProductGrid products={related} locale={locale} />
        </section>
      ) : null}
    </div>
  );
}
