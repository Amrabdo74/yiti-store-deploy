import { ProductCard } from "./product-card";
import { SectionHeader } from "./section-header";
import type { ProductCard as ProductCardData } from "@yiti/shared";

/**
 * One row of products that scrolls sideways instead of wrapping.
 *
 * The old home page put five products in a row on a wide screen and two on a
 * narrow one, with the rest reached by scrolling, so the row keeps its height
 * however many products the category holds.
 */
export function ProductCarousel({
  title,
  href,
  products,
  locale,
}: {
  title: string;
  href: string;
  products: ProductCardData[];
  locale: string;
}) {
  if (products.length === 0) return null;

  return (
    <section className="mx-auto w-full max-w-6xl px-4 pt-10">
      <SectionHeader title={title} action={{ label: "عرض الكل", href }} className="border-b border-line pb-3" />
      <ul className="mt-4 flex snap-x snap-mandatory gap-[7.5px] overflow-x-auto pb-2 [scrollbar-width:thin]">
        {products.map((product) => (
          <li
            key={product.id}
            className="w-[calc(50%-4px)] shrink-0 snap-start sm:w-[calc(33.333%-5px)] lg:w-[calc(20%-6px)]"
          >
            <ProductCard product={product} locale={locale} />
          </li>
        ))}
      </ul>
    </section>
  );
}
