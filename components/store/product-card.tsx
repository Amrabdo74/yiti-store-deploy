import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { formatPrice } from "@/lib/format";
import { productImageUrl } from "@/lib/images";
import type { ProductCard as ProductCardData } from "@/lib/queries";

export function ProductCard({ product }: { product: ProductCardData }) {
  const image = productImageUrl(product.image);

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
            alt={product.name}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <span className="flex h-full w-full items-center justify-center bg-gradient-to-br from-brand-50 to-canvas text-2xl font-semibold text-brand-300">
            {product.name.slice(0, 1)}
          </span>
        )}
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
        <p className="mt-auto text-base font-semibold text-brand-800">{formatPrice(product.price)}</p>
      </div>
    </article>
  );
}
