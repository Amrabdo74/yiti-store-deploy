import { Prisma } from "@prisma/client";
import { db } from "../common/db";
import { languagePreference, preferredField, preferredRow } from "../common/languages";
import type { CategoryDetail, CategoryNode, CategorySummary } from "@yiti/shared";

/**
 * Category reads.
 *
 * OpenCart keeps category text in oc_category_description (one row per
 * language) and the ancestor tree in oc_category_path (one row per ancestor,
 * including the category itself at level 0). Everything here filters by
 * status and by the language row, so no inactive or untranslated category
 * reaches the storefront.
 */

export type CategoryProductCount = { id: number; count: number };

/**
 * How many products hang directly off each category.
 *
 * The old catalogue repeats a top-level name under several ids and the copies
 * do not hold the same products (آلات القهوة appears with 2, 38 and 50), so the
 * storefront needs the real numbers to pick the copy worth showing. Counted
 * for products that are enabled and assigned to the store, the same filters the
 * listing uses.
 */
export async function categoryProductCounts(storeId = 0): Promise<CategoryProductCount[]> {
  const rows = await db.productToCategory.groupBy({
    by: ["category_id"],
    where: { product: { status: true, productToStores: { some: { store_id: storeId } } } },
    _count: { product_id: true },
  });

  return rows.map((row) => ({ id: row.category_id, count: row._count.product_id }));
}

/**
 * Every active category of one store as a tree, built in one query.
 *
 * The catalogue also holds categories that belong to another store in the same
 * database (a second shop's tree), which is why the same name can appear twice.
 * The storefront shows its own store's categories; if that filter would leave
 * nothing, the unfiltered tree is used so the menu never goes empty.
 */
export async function getCategoryTree(params: {
  languageId: number;
  storeId?: number;
}): Promise<CategoryNode[]> {
  const languageIds = await languagePreference(params.languageId);
  const storeId = params.storeId ?? 0;
  const baseWhere: Prisma.CategoryWhereInput = {
    status: true,
    categoryDescriptions: { some: { language_id: { in: languageIds } } },
  };

  const filtered = await db.category.findMany({
    where: { ...baseWhere, categoryToStores: { some: { store_id: storeId } } },
    select: { category_id: true },
  });

  const rows = await db.category.findMany({
    where: filtered.length > 0 ? { ...baseWhere, categoryToStores: { some: { store_id: storeId } } } : baseWhere,
    select: {
      category_id: true,
      parent_id: true,
      image: true,
      categoryDescriptions: {
        where: { language_id: { in: languageIds } },
        select: { language_id: true, name: true },
      },
    },
    orderBy: [{ sort_order: "asc" }, { category_id: "asc" }],
  });

  const nodes = new Map<number, CategoryNode>();
  for (const row of rows) {
    nodes.set(row.category_id, {
      id: row.category_id,
      name: preferredRow(row.categoryDescriptions, languageIds)?.name ?? "",
      image: row.image,
      children: [],
    });
  }

  const roots: CategoryNode[] = [];
  for (const row of rows) {
    const node = nodes.get(row.category_id);
    if (!node) continue;
    const parent = row.parent_id === 0 ? undefined : nodes.get(row.parent_id);
    if (parent) parent.children.push(node);
    else roots.push(node);
  }
  return roots;
}

/** Direct children of one category, for menus and category pages. */
export async function getCategoryChildren(
  parentId: number,
  params: { languageId: number },
): Promise<CategorySummary[]> {
  const languageIds = await languagePreference(params.languageId);
  const rows = await db.category.findMany({
    where: { parent_id: parentId, status: true },
    select: {
      category_id: true,
      image: true,
      categoryDescriptions: {
        where: { language_id: { in: languageIds } },
        select: { language_id: true, name: true },
      },
    },
    orderBy: [{ sort_order: "asc" }, { category_id: "asc" }],
  });

  return rows.map((row) => ({
    id: row.category_id,
    name: preferredRow(row.categoryDescriptions, languageIds)?.name ?? "",
    image: row.image || null,
  }));
}

export async function getCategory(
  id: number,
  params: { languageId: number },
): Promise<CategoryDetail | null> {
  const languageIds = await languagePreference(params.languageId);
  const row = await db.category.findFirst({
    where: { category_id: id, status: true },
    select: {
      category_id: true,
      parent_id: true,
      image: true,
      categoryDescriptions: {
        where: { language_id: { in: languageIds } },
        select: {
          language_id: true,
          name: true,
          description: true,
          meta_title: true,
          meta_description: true,
          meta_keyword: true,
        },
      },
    },
  });
  if (!row) return null;

  const descriptions = row.categoryDescriptions;
  return {
    id: row.category_id,
    name: preferredField(descriptions, languageIds, "name"),
    image: row.image,
    description: preferredField(descriptions, languageIds, "description"),
    parentId: row.parent_id,
    meta: {
      title: preferredField(descriptions, languageIds, "meta_title"),
      description: preferredField(descriptions, languageIds, "meta_description"),
      keywords: preferredField(descriptions, languageIds, "meta_keyword"),
    },
  };
}

/** Ancestors of a category, root first, for breadcrumbs. */
export async function getCategoryBreadcrumb(
  id: number,
  params: { languageId: number },
): Promise<CategorySummary[]> {
  const paths = await db.categoryPath.findMany({
    where: { category_id: id },
    select: { path_id: true, level: true },
    orderBy: { level: "asc" },
  });
  if (paths.length === 0) return [];

  const languageIds = await languagePreference(params.languageId);
  const rows = await db.category.findMany({
    where: { category_id: { in: paths.map((p) => p.path_id) }, status: true },
    select: {
      category_id: true,
      categoryDescriptions: {
        where: { language_id: { in: languageIds } },
        select: { language_id: true, name: true },
      },
    },
  });

  const names = new Map(
    rows.map((r) => [r.category_id, preferredRow(r.categoryDescriptions, languageIds)?.name ?? ""]),
  );
  return paths
    .map((p) => ({ id: p.path_id, name: names.get(p.path_id) ?? "" }))
    .filter((c) => c.name !== "");
}

/**
 * The category plus every descendant, read from oc_category_path.
 * Used to list products of a category including its subcategories.
 */
export async function getCategorySubtreeIds(id: number): Promise<number[]> {
  const paths = await db.categoryPath.findMany({
    where: { path_id: id },
    select: { category_id: true },
  });
  if (paths.length === 0) return [id];
  return paths.map((p) => p.category_id);
}

/**
 * Resolves category names to ids, used where the old site refers to a
 * category by name only (its home page tiles and blocks).
 */
export async function findCategoryIdsByNames(
  names: string[],
  params: { languageId: number },
): Promise<Map<string, number>> {
  const wanted = names.map((name) => name.trim()).filter(Boolean);
  if (wanted.length === 0) return new Map();

  const languageIds = await languagePreference(params.languageId);
  const rows = await db.categoryDescription.findMany({
    where: { language_id: { in: languageIds }, name: { in: wanted } },
    select: { name: true, category_id: true },
  });

  return new Map(rows.map((row) => [row.name.toLowerCase(), row.category_id]));
}
