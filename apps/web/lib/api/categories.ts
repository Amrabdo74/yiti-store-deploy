import type { CategoryDetail, CategoryNode, CategorySummary } from "@yiti/shared";
import { ApiError, apiFetch } from "./client";

export async function getCategoryTree(params: { languageId: number; lang?: string }): Promise<CategoryNode[]> {
  return apiFetch<CategoryNode[]>("/api/categories", {
    query: { languageId: params.languageId, lang: params.lang },
  });
}

export type TopCategory = {
  id: number;
  name: string;
  image: string | null;
  /** Products attached directly to this category, from /api/categories/counts. */
  count: number;
};

/** Same name ignoring case and repeated spaces. */
function categoryKey(name: string): string {
  return name.replace(/\s+/g, " ").trim().toLowerCase();
}

/** Products per category, so a repeated name can point at the copy that has stock. */
export async function getCategoryCounts(): Promise<Map<number, number>> {
  const rows = await apiFetch<{ id: number; count: number }[]>("/api/categories/counts");
  return new Map(rows.map((row) => [row.id, row.count]));
}

/**
 * Top-level categories in the API's own order, one entry per name.
 *
 * The old catalogue grew by import and now holds several roots that share a
 * name under different ids, with different products under each (آلات القهوة
 * appears with 2, 38 and 50). The storefront shows one tile per name, keeps the
 * position of the first one, and points at whichever copy holds the most
 * products. The stored data is left untouched.
 */
export async function getTopLevelCategories(languageId: number, lang?: string): Promise<TopCategory[]> {
  const [tree, counts] = await Promise.all([
    getCategoryTree({ languageId, lang }),
    // Counts are a nice-to-have: the tiles still render if that call fails.
    getCategoryCounts().catch(() => new Map<number, number>()),
  ]);

  const groups = new Map<string, TopCategory[]>();
  const order: string[] = [];

  for (const node of tree) {
    const name = node.name.replace(/\s+/g, " ").trim();
    if (!name) continue;
    const key = categoryKey(name);
    const entry: TopCategory = { id: node.id, name, image: node.image, count: counts.get(node.id) ?? 0 };
    const group = groups.get(key);
    if (group) {
      group.push(entry);
    } else {
      groups.set(key, [entry]);
      order.push(key);
    }
  }

  return order.map((key) => {
    const group = groups.get(key) ?? [];
    // Richest copy wins; on a tie the first id in the API order stays.
    return group.reduce((best, entry) => (entry.count > best.count ? entry : best), group[0]);
  });
}

export async function getCategoryChildren(
  parentId: number,
  params: { languageId: number; lang?: string },
): Promise<CategorySummary[]> {
  return apiFetch<CategorySummary[]>(`/api/categories/${parentId}/children`, {
    query: { languageId: params.languageId, lang: params.lang },
  });
}

export async function getCategory(
  id: number,
  params: { languageId: number; lang?: string },
): Promise<CategoryDetail | null> {
  try {
    return await apiFetch<CategoryDetail>(`/api/categories/${id}`, {
      query: { languageId: params.languageId, lang: params.lang },
    });
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
}

export async function getCategoryBreadcrumb(
  id: number,
  params: { languageId: number; lang?: string },
): Promise<CategorySummary[]> {
  return apiFetch<CategorySummary[]>(`/api/categories/${id}/breadcrumb`, {
    query: { languageId: params.languageId, lang: params.lang },
  });
}

export async function findCategoryIdsByNames(
  names: string[],
  params: { languageId: number },
): Promise<Map<string, number>> {
  if (names.length === 0) return new Map();
  const result = await apiFetch<{ ids: Record<string, number> }>("/api/categories/ids", {
    query: { names: names.join(","), languageId: params.languageId },
  });
  return new Map(Object.entries(result.ids));
}

export type NavCategory = { id: number; name: string; children: { id: number; name: string }[] };

/** Children by name, first id wins: the catalogue repeats a few names inside a parent. */
function dedupeByName(nodes: { id: number; name: string }[]): { id: number; name: string }[] {
  const seen = new Set<string>();
  const kept: { id: number; name: string }[] = [];
  for (const node of nodes) {
    const name = node.name.replace(/\s+/g, " ").trim();
    if (!name) continue;
    const key = categoryKey(name);
    if (seen.has(key)) continue;
    seen.add(key);
    kept.push({ id: node.id, name });
  }
  return kept;
}

/**
 * The whole category tree for the header's categories panel.
 *
 * Top level follows the same rule as the tiles (one entry per name, pointing at
 * the copy with the most products, in the API's order); every entry carries its
 * own children so the panel can expand it in place.
 */
export async function getCategoryNav(languageId: number, lang?: string): Promise<NavCategory[]> {
  const [tree, counts] = await Promise.all([
    getCategoryTree({ languageId, lang }),
    getCategoryCounts().catch(() => new Map<number, number>()),
  ]);

  const groups = new Map<string, { node: (typeof tree)[number]; count: number }[]>();
  const order: string[] = [];

  for (const node of tree) {
    const name = node.name.replace(/\s+/g, " ").trim();
    if (!name) continue;
    const key = categoryKey(name);
    const entry = { node, count: counts.get(node.id) ?? 0 };
    const group = groups.get(key);
    if (group) {
      group.push(entry);
    } else {
      groups.set(key, [entry]);
      order.push(key);
    }
  }

  return order.map((key) => {
    const group = groups.get(key) ?? [];
    const best = group.reduce((winner, entry) => (entry.count > winner.count ? entry : winner), group[0]);
    return {
      id: best.node.id,
      name: best.node.name.replace(/\s+/g, " ").trim(),
      children: dedupeByName(best.node.children ?? []),
    };
  });
}
