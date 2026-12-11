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

/**
 * The slider, per language.
 *
 * The old store ships each banner twice, Arabic and English, with the words
 * baked into the picture. Serving the English one on an Arabic page put
 * English text in the middle of the Arabic home, so the pair is picked by the
 * page's own language and the files are served from this site rather than
 * hotlinked from the old store.
 */
const slides: Record<"ar" | "en", HomeSlide[]> = {
  ar: [
    { url: "/banners/ar-promo.jpeg", title: "" },
    { url: "/banners/ar-coffee.jpeg", title: "" },
    { url: "/banners/ar-walkmachine.jpeg", title: "" },
    { url: "/banners/ar-masar.jpeg", title: "" },
  ],
  en: [
    { url: "/banners/en-promo.jpeg", title: "" },
    { url: "/banners/en-coffee.jpeg", title: "" },
    { url: "/banners/en-walkmachine.jpeg", title: "" },
    { url: "/banners/en-masar.jpeg", title: "" },
  ],
};

export function homeSlidesFor(locale: "ar" | "en"): HomeSlide[] {
  return slides[locale] ?? slides.ar;
}

/** The old capture, kept for the tiles and section titles below. */
export const homeSlides: HomeSlide[] = data.sliders;
export const homeCategoryTiles: HomeCategoryTile[] = data.categories;

/** Section titles as they appear on the old site. */
export const homeSections = data.sections.map((section) => section.title);
