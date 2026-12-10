import Link from "next/link";
import type { HomeCategoryTile } from "@/content/home";

/**
 * Category tiles exactly as the old home page shows them (same images, same
 * labels). Each tile links to the matching category when it exists in the
 * catalogue, and to a search for that name otherwise.
 */
export function CategoryStrip({
  tiles,
  hrefFor,
}: {
  tiles: HomeCategoryTile[];
  hrefFor: (name: string) => string;
}) {
  if (tiles.length === 0) return null;

  return (
    <ul className="grid grid-cols-3 gap-3 sm:grid-cols-6">
      {tiles.map((tile) => (
        <li key={tile.image}>
          <Link
            href={hrefFor(tile.name)}
            className="group flex flex-col items-center gap-2 rounded-[var(--radius-card)] border border-line bg-surface p-3 text-center transition-colors hover:border-line-strong"
          >
            <span className="relative block aspect-square w-full overflow-hidden rounded-[var(--radius-control)] bg-canvas">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={tile.image}
                alt=""
                loading="lazy"
                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
              />
            </span>
            <span className="line-clamp-2 text-xs font-medium text-ink-soft group-hover:text-brand-800">
              {tile.name}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
