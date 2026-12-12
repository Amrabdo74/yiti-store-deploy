import { LocaleLink } from "@/lib/i18n/link";
import { Price } from "./price";
import { AddToCart } from "./add-to-cart";
import { SaveButtons } from "./save-buttons";
import { SafeImage } from "./safe-image";
import { productImageUrl } from "@/lib/images";
import type { ProductCard as ProductCardData } from "@yiti/shared";
import { translator } from "@/lib/i18n/dictionaries";
import { normalizeLocale } from "@/lib/i18n/config";

/**
 * The list view of a listing: one product per row, the picture on the leading
 * side and the details beside it, the way the old store's list layout reads.
 */
export function ProductList({
  products,
  locale,
}: {
  products: ProductCardData[];
  locale: string;
}) {
  const t = translator(normalizeLocale(locale));

  return (
    <ul className="divide-y divide-line border border-line bg-surface">
      {products.map((product) => (
        <li key={product.id} className="flex gap-4 p-3">
          <LocaleLink
            href={`/product/${product.id}`}
            className="relative block h-28 w-28 shrink-0 overflow-hidden bg-canvas sm:h-32 sm:w-32"
          >
            <SafeImage
              src={productImageUrl(product.image)}
              className="h-full w-full object-contain transition-transform duration-300 hover:scale-105"
            />
          </LocaleLink>

          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <LocaleLink
                  href={`/product/${product.id}`}
                  className="line-clamp-2 text-sm font-medium text-ink hover:text-brand-800 sm:text-base"
                >
                  {product.name}
                </LocaleLink>
                {product.model ? (
                  <p className="mt-1 text-xs text-muted" dir="ltr">
                    {t("كود المنتج:")} {product.model}
                  </p>
                ) : null}
                {product.manufacturer ? <p className="mt-1 text-xs text-muted">{product.manufacturer}</p> : null}
                {product.excerpt ? (
                  <p className="mt-2 line-clamp-3 text-xs leading-6 text-muted">{product.excerpt}</p>
                ) : null}
              </div>
              <div className="shrink-0">
                <SaveButtons productId={product.id} />
              </div>
            </div>

            <div className="mt-2 flex flex-wrap items-center gap-3">
              <div className="flex items-baseline gap-2">
                <p className="text-base font-semibold text-brand-800">
                  <Price value={product.price} locale={locale} />
                </p>
                {product.compareAt ? (
                  <p className="text-xs text-muted line-through">
                    <Price value={product.compareAt} locale={locale} />
                  </p>
                ) : null}
              </div>
              <span
                className={
                  product.inStock
                    ? "rounded-full bg-brand-50 px-2.5 py-1 text-[11px] font-medium text-brand-800"
                    : "rounded-full bg-canvas px-2.5 py-1 text-[11px] font-medium text-muted"
                }
              >
                {product.inStock ? t("متوفر") : t("غير متوفر")}
              </span>
            </div>

            <div className="mt-3">
              <AddToCart
                compact
                product={{
                  id: product.id,
                  name: product.name,
                  image: product.image,
                  model: product.model ?? "",
                  price: product.price,
                  inStock: product.inStock,
                }}
              />
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}
