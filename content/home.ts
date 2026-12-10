import raw from "./old-home.json";

/**
 * The old home page's own blocks, captured from the live store.
 *
 * Nothing here is written copy: slider images, category tiles and section
 * titles are the store's existing content. Blocks whose text could not be
 * captured (customer testimonials) are left out rather than invented.
 */
export type HomeSlide = { url: string; title: string };
export type HomeCategoryTile = { image: string; name: string };

const data = raw as {
  sliders: HomeSlide[];
  categories: HomeCategoryTile[];
  sections: { title: string; items: unknown[] }[];
};

export const homeSlides: HomeSlide[] = data.sliders;
export const homeCategoryTiles: HomeCategoryTile[] = data.categories;

/** Section titles as they appear on the old site. */
export const homeSections = data.sections.map((section) => section.title);
