import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { formatPrice } from "@/lib/format";
import { productImageUrl } from "@/lib/images";
import type { ProductCard as ProductCardData } from "@yiti/shared";

/** Percentage off, rounded the way the old store prints it ("-15 %"). */
function discountPercent(price: number, compareAt: number): number | null {
  if (compareAt <= 0 || price >= compareAt) return null;
  const percent = Math.round(((compareAt - price) / compareAt) * 100);
  return percent > 0 ? percent : null;
}

export function ProductCard({ product }: { product: ProductCardData }) {
  const image = productImageUrl(product.image);
  const discount = product.compareAt ? discountPercent(product.price, product.compareAt) : null;

  return (
    <article className="group flex flex-col overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface transition-colors hover:border-line-strong">
      <Link
        href={`/product/${product.id}`}
        className="relative block aspect-[4/5] overflow-hidden bg-canvas"
      >
        {image ? (
          // Images come from the store's own media folder; the optimizer is
          // configured once the media host is decided.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={image}
            alt=""
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <span className="flex h-full w-full items-center justify-center bg-gradient-to-br from-brand-50 to-canvas text-2xl font-semibold text-brand-300">
            {product.name.slice(0, 1)}
          </span>
        )}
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
      </Link>

      <div className="flex flex-1 flex-col gap-2 p-4">
        {product.manufacturer ? (
          <Badge tone="muted" className="w-fit">
            {product.manufacturer}
          </Badge>
        ) : null}
        <h3 className="line-clamp-2 text-sm font-medium leading-6 text-ink">
          <Link href={`/product/${product.id}`} className="hover:text-brand-800">
            {product.name}
          </Link>
        </h3>
        <p className="mt-auto flex items-baseline gap-2">
          <span className="text-base font-semibold text-brand-800">{formatPrice(product.price)}</span>
          {product.compareAt ? (
            <span className="text-xs text-ink-soft line-through">{formatPrice(product.compareAt)}</span>
          ) : null}
        </p>
      </div>
    </article>
  );
}
