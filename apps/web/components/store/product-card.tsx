import { LocaleLink } from "@/lib/i18n/link";
import { Price } from "./price";
import { SafeImage } from "./safe-image";
import { Badge } from "@/components/ui/badge";
import { ProductCardActions } from "./product-card-actions";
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
          alt={product.name}
          className="h-full w-full object-contain transition-transform duration-300 group-hover:scale-[1.03]"
          fallbackClassName="flex h-full w-full flex-col items-center justify-center gap-2 bg-brand-50"
          logoClassName="h-10 w-10 object-contain opacity-70"
          fallbackLabel={locale === "en" ? "No image yet" : "لا توجد صورة"}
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
        {/* The card's own controls: on the picture's right edge, never over the
            name, and folded away on a phone until the shopper taps for them. */}
        <ProductCardActions product={product} locale={locale} />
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
        {/* The clamp lives on the link inside the heading: the heading is a flex
            child, and a flex child's display is rewritten to flow-root, which
            switches -webkit-box (and with it the clamp) off. */}
        <h3 className="min-h-[3rem] text-sm font-medium leading-6 text-ink">
          <LocaleLink
            href={`/product/${product.id}`}
            className="line-clamp-2 hover:text-brand-800"
            style={{ display: "-webkit-box", WebkitBoxOrient: "vertical", WebkitLineClamp: 2, overflow: "hidden" }}
          >
            {product.name}
          </LocaleLink>
        </h3>
        <p className="mt-1 flex items-baseline gap-2">
          <span className="text-base font-semibold text-brand-800"><Price value={product.price} locale={locale} /></span>
          {product.compareAt ? (
            <span className="text-xs text-ink-soft line-through"><Price value={product.compareAt} locale={locale} /></span>
          ) : null}
        </p>
      </div>
    </article>
  );
}
