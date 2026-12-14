import { LocaleLink } from "@/lib/i18n/link";
import { productImageUrl } from "@/lib/images";
import type { CategoryNode } from "@yiti/shared";

export function CategoryTile({ category }: { category: CategoryNode }) {
  const image = productImageUrl(category.image);

  return (
    <LocaleLink
      href={`/category/${category.id}`}
      className="group relative flex aspect-[4/3] flex-col justify-end overflow-hidden rounded-[var(--radius-card)] border border-line bg-brand-800 p-4 text-white transition-transform hover:-translate-y-0.5"
    >
      {image ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={image}
          alt=""
          loading="lazy"
          className="category-thumb-image absolute inset-0 h-full w-full object-cover opacity-70 transition-opacity group-hover:opacity-80"
        />
      ) : (
        <span className="absolute inset-0 bg-gradient-to-t from-brand-900/80 to-brand-600/30" />
      )}
      <span className="relative text-base font-semibold leading-6 drop-shadow-sm">{category.name}</span>
      {category.children.length > 0 ? (
        <span className="relative mt-1 text-xs text-white/75">
          {category.children.length} أقسام فرعية
        </span>
      ) : null}
    </LocaleLink>
  );
}
