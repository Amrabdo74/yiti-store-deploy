import { LocaleLink } from "@/lib/i18n/link";
import { SafeImage } from "./safe-image";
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
          <li key={tile.id} className="h-full">
            <LocaleLink
              href={`/category/${tile.id}`}
              className="group flex h-full flex-col items-center gap-2 rounded-[var(--radius-card)] border border-line bg-surface p-3 text-center transition-colors hover:border-line-strong"
            >
              <span className="relative block aspect-square w-full overflow-hidden rounded-[var(--radius-control)] bg-canvas">
                {/* A missing path, or one the image host no longer serves, shows the logo. */}
                <SafeImage
                  src={image}
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
              </span>
              {/* Two lines of space, always: a one-line name must not make its
                  tile shorter than its neighbours. */}
              <span className="line-clamp-2 flex min-h-8 items-start justify-center text-xs font-medium leading-4 text-ink-soft group-hover:text-brand-800">
                {tile.name}
              </span>
            </LocaleLink>
          </li>
        );
      })}
    </ul>
  );
}
