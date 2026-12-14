import { LocaleLink } from "@/lib/i18n/link";
import rows from "@/content/home-categories.json";

export type HomeCategory = { id: number; ar: string; en: string; file: string };

/**
 * The home page's category row.
 *
 * The twenty-four shops-within-the-shop the old store showed, in its own order
 * and with its own pictures: eight in a row on a wide screen, four on a tablet,
 * two on a phone, square corners and the old store's tight gap. The list is a
 * file in the repo, not a catalogue query, because this row is editorial: it is
 * the old home page's selection, not every top-level category.
 */
export function HomeCategoryStrip({ locale }: { locale: "ar" | "en" }) {
  const categories = rows as HomeCategory[];
  if (categories.length === 0) return null;

  return (
    <ul className="grid grid-cols-2 gap-[7.5px] sm:grid-cols-4 xl:grid-cols-8">
      {categories.map((category) => (
        <li key={category.id}>
          <LocaleLink
            href={`/category/${category.id}`}
            className="group flex h-full flex-col items-center gap-1.5 border border-line bg-surface p-2 text-center transition-colors hover:border-line-strong sm:gap-2"
          >
            {/* On a phone the tile is half the screen, so the picture is capped:
                a full-width square would be three times the old store's size. */}
            <span className="category-thumb-image block aspect-square w-[84px] overflow-hidden bg-canvas sm:w-full">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`/categories/${category.file}`}
                alt={locale === "en" ? category.en : category.ar}
                className="h-full w-full object-contain transition-transform duration-300 group-hover:scale-105"
                loading="lazy"
                width={200}
                height={200}
              />
            </span>
            <span className="line-clamp-2 flex min-h-7 items-start justify-center text-[11px] font-medium leading-4 text-ink-soft group-hover:text-brand-800 sm:min-h-8 sm:text-xs">
              {locale === "en" ? category.en : category.ar}
            </span>
          </LocaleLink>
        </li>
      ))}
    </ul>
  );
}
