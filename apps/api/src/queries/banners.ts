import { db } from "../common/db";
import { getLanguages } from "../queries/languages";

/**
 * The banners the store shows, and their images.
 *
 * A banner is a name and a switch; its slides are rows in `oc_banner_image`,
 * one per language, each with a title, a link and an image path. The storefront
 * reads the rows in sort order, so the order set here is the order a shopper
 * sees.
 */

export type AdminBannerImage = {
  id: number;
  languageId: number;
  languageCode: string;
  title: string;
  link: string;
  image: string;
  sortOrder: number;
};

export type AdminBanner = {
  id: number;
  name: string;
  status: boolean;
  images: AdminBannerImage[];
};

export async function listBanners(): Promise<AdminBanner[]> {
  const [banners, images, languages] = await Promise.all([
    db.banner.findMany({ orderBy: { banner_id: "asc" } }),
    db.bannerImage.findMany({ orderBy: [{ banner_id: "asc" }, { sort_order: "asc" }, { banner_image_id: "asc" }] }),
    getLanguages(),
  ]);
  const codeById = new Map(languages.map((language) => [language.id, language.code]));
  return banners.map((banner) => ({
    id: banner.banner_id,
    name: banner.name,
    status: banner.status,
    images: images
      .filter((image) => image.banner_id === banner.banner_id)
      .map((image) => ({
        id: image.banner_image_id,
        languageId: image.language_id,
        languageCode: codeById.get(image.language_id) ?? "",
        title: image.title,
        link: image.link,
        image: image.image,
        sortOrder: image.sort_order,
      })),
  }));
}

export async function createBanner(name: string): Promise<number> {
  const row = await db.banner.create({ data: { name, status: true }, select: { banner_id: true } });
  return row.banner_id;
}

export async function updateBanner(id: number, input: { name?: string; status?: boolean }): Promise<void> {
  await db.banner.update({
    where: { banner_id: id },
    data: {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.status !== undefined ? { status: input.status } : {}),
    },
  });
}

export async function deleteBanner(id: number): Promise<void> {
  await db.$transaction([
    db.bannerImage.deleteMany({ where: { banner_id: id } }),
    db.banner.delete({ where: { banner_id: id } }),
  ]);
}

/** Adds a slide to a banner, named in every language the store runs. */
export async function createBannerImage(
  bannerId: number,
  input: { title: string; link: string; image: string; sortOrder: number },
): Promise<number> {
  const languages = await getLanguages();
  if (languages.length === 0) throw new Error("no language");
  let first: number | null = null;
  for (const language of languages) {
    const row = await db.bannerImage.create({
      data: {
        banner_id: bannerId,
        language_id: language.id,
        title: input.title,
        link: input.link,
        image: input.image,
        sort_order: input.sortOrder,
      },
      select: { banner_image_id: true },
    });
    if (first === null) first = row.banner_image_id;
  }
  return first ?? 0;
}

export async function updateBannerImage(
  id: number,
  input: { title?: string; link?: string; image?: string; sortOrder?: number },
): Promise<void> {
  await db.bannerImage.update({
    where: { banner_image_id: id },
    data: {
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.link !== undefined ? { link: input.link } : {}),
      ...(input.image !== undefined ? { image: input.image } : {}),
      ...(input.sortOrder !== undefined ? { sort_order: input.sortOrder } : {}),
    },
  });
}

export async function deleteBannerImage(id: number): Promise<void> {
  await db.bannerImage.delete({ where: { banner_image_id: id } });
}

export type AdminSeoUrl = { id: number; keyword: string; query: string; languageCode: string; storeId: number; storeName: string };

/** The SEO keywords that map a readable path to a store query. */
export async function listSeoUrls(limit = 500): Promise<AdminSeoUrl[]> {
  const [rows, languages, stores] = await Promise.all([
    db.seoUrl.findMany({ orderBy: { seo_url_id: "desc" }, take: limit }),
    getLanguages(),
    db.store.findMany({ select: { store_id: true, name: true } }),
  ]);
  const codeById = new Map(languages.map((language) => [language.id, language.code]));
  const storeName = new Map(stores.map((store) => [store.store_id, store.name]));
  return rows.map((row) => ({
    id: row.seo_url_id,
    keyword: row.keyword,
    query: row.query,
    languageCode: codeById.get(row.language_id) ?? "",
    storeId: row.store_id,
    storeName: storeName.get(row.store_id) ?? "",
  }));
}

export async function createSeoUrl(input: { keyword: string; query: string; languageId: number }): Promise<number> {
  const existing = await db.seoUrl.findFirst({ where: { keyword: input.keyword, language_id: input.languageId } });
  if (existing) throw new Error("keyword-taken");
  const row = await db.seoUrl.create({
    data: { keyword: input.keyword, query: input.query, language_id: input.languageId, store_id: 0 },
    select: { seo_url_id: true },
  });
  return row.seo_url_id;
}

export async function updateSeoUrl(id: number, input: { keyword?: string; query?: string }): Promise<void> {
  await db.seoUrl.update({
    where: { seo_url_id: id },
    data: {
      ...(input.keyword !== undefined ? { keyword: input.keyword } : {}),
      ...(input.query !== undefined ? { query: input.query } : {}),
    },
  });
}

export async function deleteSeoUrl(id: number): Promise<void> {
  await db.seoUrl.delete({ where: { seo_url_id: id } });
}
