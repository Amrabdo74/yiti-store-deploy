import { LocaleLink } from "@/lib/i18n/link";
import { Price } from "./price";
import { SafeImage } from "./safe-image";
import { Badge } from "@/components/ui/badge";
import { SaveButtons } from "./save-buttons";
import { QuickView } from "./quick-view";
import { productImageUrl } from "@/lib/images";
import type { ProductCard as ProductCardData } from "@yiti/shared";

/** Percentage off, rounded the way the old store prints it ("-15 %"). */
function discountPercent(price: number, compareAt: number): number | null {
  if (compareAt <= 0 || price >= compareAt) return null;
  const percent = Math.round(((compareAt - price) / compareAt) * 100);
  return percent > 0 ? percent : null;
}

/** Price prints in the page language, passed in by the listing. */
export function ProductCard({ product, locale }: { product: ProductCardData; locale: string }) {
  const image = productImageUrl(product.image);
  const discount = product.compareAt ? discountPercent(product.price, product.compareAt) : null;

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface transition-colors hover:border-line-strong">
      <div className="relative">
      <LocaleLink
        href={`/product/${product.id}`}
        className="relative block aspect-square overflow-hidden bg-canvas"
      >
        {/* Images come from the store's own media folder; the optimizer is
            configured once the media host is decided. A path that is missing or
            404s shows the store logo rather than a broken icon. */}
        <SafeImage
          src={image}
          className="h-full w-full object-contain transition-transform duration-300 group-hover:scale-[1.03]"
          fallbackClassName="flex h-full w-full items-center justify-center bg-gradient-to-br from-brand-50 to-canvas"
          logoClassName="h-1/3 w-1/3 object-contain opacity-50"
        />
        {discount ? (
          <span className="absolute start-2 top-2 rounded bg-[#e02b27] px-1.5 py-0.5 text-[11px] font-semibold text-white">
            -{discount} %
          </span>
        ) : null}
        {!product.inStock ? (
          <span className="absolute inset-x-0 bottom-0 bg-ink/75 px-3 py-1.5 text-center text-xs font-medium text-white">
            غير متوفر حاليًا
          </span>
        ) : null}
      </LocaleLink>
        {/* Saving a product sits on the picture's trailing corner, outside the
            link, so the heart never opens the product page. */}
        <div className="absolute end-2 top-2 z-10">
          <SaveButtons productId={product.id} />
        </div>
        <div className="absolute inset-x-2 bottom-2 z-10 flex justify-center transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100">
          <QuickView product={product} locale={locale} />
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-2 p-4">
        {product.manufacturer ? (
          <Badge tone="muted" className="w-fit">
            {product.manufacturer}
          </Badge>
        ) : null}
        {/* Two lines reserved, so a short title leaves the price where it is
            on every card in the row. */}
        {/* Three lines always reserved: a long title (English especially) shows in
            full, and every card in a row keeps the same height. */}
        <h3 className="line-clamp-3 min-h-[4.5rem] text-sm font-medium leading-6 text-ink">
          <LocaleLink href={`/product/${product.id}`} className="hover:text-brand-800">
            {product.name}
          </LocaleLink>
        </h3>
        <p className="mt-auto flex items-baseline gap-2">
          <span className="text-base font-semibold text-brand-800"><Price value={product.price} locale={locale} /></span>
          {product.compareAt ? (
            <span className="text-xs text-ink-soft line-through"><Price value={product.compareAt} locale={locale} /></span>
          ) : null}
        </p>
      </div>
    </article>
  );
}
