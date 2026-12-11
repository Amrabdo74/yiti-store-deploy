import raw from "./old-home.json";

/**
 * The old home page's own blocks, captured from the live store.
 *
 * Nothing here is written copy: slider images, category tiles and section
 * titles are the store's existing content. Blocks whose text could not be
 * captured (customer testimonials) are left out rather than invented.
 */
export type HomeSlide = { url: string; title: string; href?: string };
export type HeroBanner = { url: string; href: string; title: string };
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
const OLD = "https://yitistore.com/image/cache/catalog";

/**
 * The live old store's own slider and side banners, hotlinked.
 *
 * The words are burned into the pictures, so there is no copy to translate and
 * no second set for English: the old store serves this same set on both of its
 * home pages.
 */
const slides: Record<"ar" | "en", HomeSlide[]> = {
  ar: [
    { url: `${OLD}/sliders_imges/WhatsApp%20Image%202026-03-30%20at%208.21.04%20PM%20(4)-2000x700w.jpeg`, title: "", href: "/products" },
    { url: `${OLD}/sliders_imges/WhatsApp%20Image%202026-03-30%20at%208.21.04%20PM-2000x700w.jpeg`, title: "", href: "/products" },
    { url: `${OLD}/sliders_imges/WhatsApp%20Image%202026-03-30%20at%208.28.05%20PM-2000x700w.jpeg`, title: "", href: "/products" },
    { url: `${OLD}/sliders_imges/WhatsApp%20Image%202026-03-30%20at%208.21.05%20PM-2000x700w.jpeg`, title: "", href: "/products" },
    { url: `${OLD}/sliders_imges/BannerCoffee-ar-2000x700w.jpeg`, title: "", href: "/products" },
    { url: `${OLD}/sliders_imges/walkmachine1-ar-2000x700w.jpeg`, title: "", href: "/products" },
    { url: `${OLD}/Ayiti/SlidersImages/SliderMasar-ar-2000x700w.jpeg`, title: "", href: "/products" },
  ],
  en: [],
};
slides.en = slides.ar;

/** The two banners beside the slider: the old store's own, at its own 2.45:1. */
const banners: Record<"ar" | "en", HeroBanner[]> = {
  ar: [
    { url: `${OLD}/sliders_imges/WhatsApp%20Image%202026-03-31%20at%202.38.16%20AM-800x326h.jpeg`, href: "/offers", title: "" },
    { url: `${OLD}/sliders_imges/WhatsApp%20Image%202026-03-31%20at%208.47.01%20AM%20(2)-800x326w.jpeg`, href: "/offers", title: "" },
  ],
  en: [],
};
banners.en = banners.ar;

export function homeBannersFor(locale: "ar" | "en"): HeroBanner[] {
  return banners[locale] ?? banners.ar;
}

export function homeSlidesFor(locale: "ar" | "en"): HomeSlide[] {
  return slides[locale] ?? slides.ar;
}

/** The old capture, kept for the tiles and section titles below. */
export const homeSlides: HomeSlide[] = data.sliders;
export const homeCategoryTiles: HomeCategoryTile[] = data.categories;

/** Section titles as they appear on the old site. */
export const homeSections = data.sections.map((section) => section.title);
