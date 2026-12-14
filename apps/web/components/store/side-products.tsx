import { LocaleLink } from "@/lib/i18n/link";
import { Price } from "./price";
import { SafeImage } from "./safe-image";
import { productImageUrl } from "@/lib/images";
import type { ProductCard } from "@yiti/shared";

/**
 * The narrow product column the old category page keeps on both sides of the grid:
 * a heading and a short list of compact rows — picture, name, price, and the cart
 * button — the same blocks the old store's side-products modules print.
 */
export function SideProducts({
  title,
  products,
  locale,
  href,
}: {
  title: string;
  products: ProductCard[];
  locale: string;
  href?: string;
}) {
  if (products.length === 0) return null;
  return (
    <aside className="hidden lg:block">
      <div className="border-b border-line pb-2 text-center text-sm font-semibold text-ink">{title}</div>
      <ul className="mt-3 space-y-3">
        {products.map((product) => (
          <li key={product.id} className="flex gap-2 border-b border-line pb-3">
            <LocaleLink href={`/product/${product.id}`} className="block size-16 shrink-0 overflow-hidden bg-canvas">
              <SafeImage
                src={productImageUrl(product.image)}
                alt={product.name}
                className="h-full w-full object-contain"
                fallbackClassName="flex h-full w-full items-center justify-center bg-canvas"
              />
            </LocaleLink>
            <div className="min-w-0 flex-1">
              <LocaleLink href={`/product/${product.id}`} className="line-clamp-2 text-xs leading-5 text-ink-soft hover:text-brand-800">
                {product.name}
              </LocaleLink>
              <div className="mt-1 text-xs">
                <Price value={product.price} locale={locale} />
              </div>
            </div>
          </li>
        ))}
      </ul>
      {href ? (
        <LocaleLink href={href} className="mt-2 inline-block text-xs text-brand-700">
          عرض الكل
        </LocaleLink>
      ) : null}
    </aside>
  );
}
