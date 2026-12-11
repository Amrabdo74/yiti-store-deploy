import Link from "next/link";
import type { TopCategory } from "@/lib/api/categories";
import { productImageUrl } from "@/lib/images";

/**
 * Category tiles.
 *
 * Names, images and order come from /api/categories; nothing here is written
 * copy. Each tile links to its own category page.
 */
export function CategoryStrip({
  categories,
  limit,
}: {
  categories: TopCategory[];
  limit?: number;
}) {
  const tiles = limit && limit > 0 ? categories.slice(0, limit) : categories;
  if (tiles.length === 0) return null;

  return (
    <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6">
      {tiles.map((tile) => {
        const image = productImageUrl(tile.image);
        return (
          <li key={tile.id}>
            <Link
              href={`/category/${tile.id}`}
              className="group flex flex-col items-center gap-2 rounded-[var(--radius-card)] border border-line bg-surface p-3 text-center transition-colors hover:border-line-strong"
            >
              <span className="relative block aspect-square w-full overflow-hidden rounded-[var(--radius-control)] bg-canvas">
                {image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={image}
                    alt=""
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                ) : (
                  <span className="flex h-full w-full items-center justify-center text-lg font-semibold text-brand-300">
                    {tile.name.slice(0, 1)}
                  </span>
                )}
              </span>
              <span className="line-clamp-2 text-xs font-medium text-ink-soft group-hover:text-brand-800">
                {tile.name}
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
