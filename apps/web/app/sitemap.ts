import type { MetadataRoute } from "next";
import { INFO_PAGE_SLUGS } from "@/content/pages";
import { listProducts } from "@/lib/api/products";
import { getCategoryTree } from "@/lib/api/categories";
import { canonicalFor } from "@/lib/seo";
import { locales } from "@/lib/i18n/config";

/**
 * The real sitemap: every page a visitor can reach, in both languages.
 *
 * The catalogue is read from the store itself at request time and kept for an
 * hour, so a product added in the dashboard shows up without a deploy. If the
 * catalogue cannot be read, the static pages are still published rather than
 * serving a broken sitemap.
 */
const STATIC_PATHS = ["/", "/products", "/search", "/brands", "/sitemap", "/contact", "/cart"];

type Entry = { path: string; lastModified?: Date; priority: number };

async function catalogueEntries(): Promise<Entry[]> {
  const entries: Entry[] = [];
  try {
    const tree = await getCategoryTree({ languageId: 1 });
    const walk = (nodes: typeof tree) => {
      for (const node of nodes) {
        entries.push({ path: `/category/${node.id}`, priority: 0.7 });
        if (node.children?.length) walk(node.children);
      }
    };
    walk(tree);
  } catch {
    // The catalogue is unreachable; the static pages below still go out.
  }
  try {
    const perPage = 500;
    let page = 1;
    let totalPages = 1;
    do {
      const chunk = await listProducts({ perPage, page, sort: "newest" });
      for (const product of chunk.items) entries.push({ path: `/product/${product.id}`, priority: 0.8 });
      totalPages = chunk.totalPages ?? 1;
      page += 1;
    } while (page <= totalPages && page <= 20);
  } catch {
    // Same: keep whatever was collected.
  }
  return entries;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const infoPages: Entry[] = INFO_PAGE_SLUGS.map((slug) => ({ path: `/${slug}`, priority: 0.5 }));
  const staticEntries: Entry[] = STATIC_PATHS.map((path) => ({ path, priority: path === "/" ? 1 : 0.6 }));
  const catalogue = await catalogueEntries();
  const all = [...staticEntries, ...infoPages, ...catalogue];

  const seen = new Set<string>();
  const rows: MetadataRoute.Sitemap = [];
  for (const entry of all) {
    for (const locale of locales) {
      const url = canonicalFor(locale, entry.path);
      if (seen.has(url)) continue;
      seen.add(url);
      rows.push({ url, lastModified: entry.lastModified ?? new Date(), changeFrequency: "weekly", priority: entry.priority });
    }
  }
  return rows;
}
