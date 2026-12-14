import { db } from "../common/db";
import { apiError } from "../common/errors";

/**
 * The category tree the dashboard edits.
 *
 * A category in this store is three things: the row itself (parent, order,
 * status, image), one description per language, and its path rows, which is
 * what the storefront uses to list everything under a branch. All three are
 * written together here, because a category without a path is invisible and a
 * category without a description has no name.
 */
export type CategoryRow = {
  id: number;
  name: string;
  parentId: number;
  sortOrder: number;
  status: boolean;
  image: string | null;
  productCount: number;
  depth: number;
  /** The storefront's own flags the old editor carries. */
  top: boolean;
  columns: number;
  description: string;
  metaTitle: string;
  metaDescription: string;
  metaKeyword: string;
};

export type CategoryInput = {
  name: string;
  description: string;
  parentId: number;
  sortOrder: number;
  status: boolean;
  /** «العرض في القائمة العلوية»; when absent the store's own rule keeps it. */
  top?: boolean;
  columns?: number;
  metaTitle?: string;
  metaDescription?: string;
  metaKeyword?: string;
  /** Names in the store's other languages, keyed by language id. */
  translations?: Record<string, string>;
};

export async function categoryRows(languageId: number): Promise<CategoryRow[]> {
  const rows = await db.category.findMany({
    select: {
      category_id: true,
      parent_id: true,
      sort_order: true,
      status: true,
      image: true,
      top: true,
      column: true,
      categoryDescriptions: {
        where: { language_id: languageId },
        select: { name: true, description: true, meta_title: true, meta_description: true, meta_keyword: true },
        take: 1,
      },
      _count: { select: { productToCategories: true } },
    },
    orderBy: [{ sort_order: "asc" }, { category_id: "asc" }],
  });

  const byParent = new Map<number, typeof rows>();
  for (const row of rows) {
    const list = byParent.get(row.parent_id) ?? [];
    list.push(row);
    byParent.set(row.parent_id, list);
  }

  // Depth first, so the screen can indent a branch without walking it again.
  const out: CategoryRow[] = [];
  const walk = (parentId: number, depth: number) => {
    for (const row of byParent.get(parentId) ?? []) {
      out.push({
        id: row.category_id,
        name: row.categoryDescriptions[0]?.name ?? "",
        parentId: row.parent_id,
        sortOrder: row.sort_order,
        status: row.status,
        image: row.image,
        productCount: row._count.productToCategories,
        depth,
        top: row.top,
        columns: row.column,
        description: row.categoryDescriptions[0]?.description ?? "",
        metaTitle: row.categoryDescriptions[0]?.meta_title ?? "",
        metaDescription: row.categoryDescriptions[0]?.meta_description ?? "",
        metaKeyword: row.categoryDescriptions[0]?.meta_keyword ?? "",
      });
      walk(row.category_id, depth + 1);
    }
  };
  walk(0, 0);

  // Anything whose parent is missing still has to be reachable from the screen.
  const seen = new Set(out.map((row) => row.id));
  for (const row of rows) {
    if (seen.has(row.category_id)) continue;
    out.push({
      id: row.category_id,
      name: row.categoryDescriptions[0]?.name ?? "",
      parentId: row.parent_id,
      sortOrder: row.sort_order,
      status: row.status,
      image: row.image,
      productCount: row._count.productToCategories,
      depth: 0,
      top: row.top,
      columns: row.column,
      description: row.categoryDescriptions[0]?.description ?? "",
      metaTitle: row.categoryDescriptions[0]?.meta_title ?? "",
      metaDescription: row.categoryDescriptions[0]?.meta_description ?? "",
      metaKeyword: row.categoryDescriptions[0]?.meta_keyword ?? "",
    });
  }
  return out;
}

async function languageIds(): Promise<number[]> {
  const rows = await db.language.findMany({ select: { language_id: true } });
  return rows.map((row) => row.language_id);
}

/** The path rows for a category: itself plus every ancestor, with the depth. */
async function pathRows(categoryId: number, parentId: number): Promise<{ path_id: number; level: number }[]> {
  const rows = [{ path_id: categoryId, level: 0 }];
  if (parentId === 0) return rows;
  const parents = await db.categoryPath.findMany({
    where: { category_id: parentId },
    select: { path_id: true, level: true },
    orderBy: { level: "asc" },
  });
  for (const parent of parents) rows.push({ path_id: parent.path_id, level: parent.level + 1 });
  return rows;
}

async function assertParent(parentId: number, self?: number): Promise<void> {
  if (parentId === 0) return;
  if (self !== undefined && parentId === self) throw apiError(400, "invalid_parent", "القسم ميقدرش يكون أب لنفسه.");
  const parent = await db.category.findUnique({ where: { category_id: parentId }, select: { category_id: true } });
  if (!parent) throw apiError(400, "invalid_parent", "القسم الأب مش موجود.");
  if (self !== undefined) {
    const descendants = await db.categoryPath.findMany({ where: { path_id: self }, select: { category_id: true } });
    if (descendants.some((row) => row.category_id === parentId)) {
      throw apiError(400, "invalid_parent", "مينفعش تنقل القسم تحت قسم تابع له.");
    }
  }
}

function cleanName(value: unknown): string {
  const text = String(value ?? "").trim();
  if (text === "") throw apiError(400, "invalid_name", "اسم القسم مطلوب.");
  if (text.length > 255) throw apiError(400, "invalid_name", "اسم القسم أطول من المسموح.");
  return text;
}

export async function createCategory(input: CategoryInput): Promise<number> {
  const name = cleanName(input.name);
  const parentId = Number(input.parentId ?? 0);
  if (!Number.isInteger(parentId) || parentId < 0) throw apiError(400, "invalid_parent", "القسم الأب غير صحيح.");
  await assertParent(parentId);

  const languages = await languageIds();
  const id = await db.$transaction(async (tx) => {
    const created = await tx.category.create({
      data: {
        parent_id: parentId,
        sort_order: Number.isInteger(input.sortOrder) ? input.sortOrder : 0,
        status: input.status,
        top: parentId === 0,
        column: 1,
        date_added: new Date(),
        date_modified: new Date(),
        // The store's own extra columns have no default in the database.
        qoyod_category_id: "",
        auto_seo_title_generate: "",
        auto_seo_generate: "",
      },
      select: { category_id: true },
    });
    const categoryId = created.category_id;

    for (const languageId of languages) {
      const translated = input.translations?.[String(languageId)]?.trim();
      await tx.categoryDescription.create({
        data: {
          category_id: categoryId,
          language_id: languageId,
          name: languageId === languages[0] ? name : translated || name,
          description: input.description ?? "",
          meta_title: "",
          meta_description: "",
          meta_keyword: "",
        },
      });
    }

    const paths = await pathRows(categoryId, parentId);
    await tx.categoryPath.createMany({
      data: paths.map((row) => ({ category_id: categoryId, path_id: row.path_id, level: row.level })),
    });
    await tx.categoryToStore.create({ data: { category_id: categoryId, store_id: 0 } });
    return categoryId;
  });

  return id;
}

export async function updateCategory(id: number, input: CategoryInput): Promise<void> {
  const existing = await db.category.findUnique({ where: { category_id: id }, select: { parent_id: true } });
  if (!existing) throw apiError(404, "not_found", "القسم مش موجود.");

  const name = cleanName(input.name);
  const parentId = Number(input.parentId ?? 0);
  if (!Number.isInteger(parentId) || parentId < 0) throw apiError(400, "invalid_parent", "القسم الأب غير صحيح.");
  await assertParent(parentId, id);

  const languages = await languageIds();
  await db.$transaction(async (tx) => {
    await tx.category.update({
      where: { category_id: id },
      data: {
        parent_id: parentId,
        sort_order: Number.isInteger(input.sortOrder) ? input.sortOrder : 0,
        status: input.status,
        // The old editor owns this flag; when it is not sent the store's own
        // rule (a root category appears in the top menu) stays in charge.
        top: typeof input.top === "boolean" ? input.top : parentId === 0,
        ...(Number.isInteger(input.columns) ? { column: Number(input.columns) } : {}),
        date_modified: new Date(),
      },
    });

    for (const languageId of languages) {
      const translated = input.translations?.[String(languageId)]?.trim();
      const value = languageId === languages[0] ? name : translated || name;
      await tx.categoryDescription.upsert({
        where: { category_id_language_id: { category_id: id, language_id: languageId } },
        create: {
          category_id: id,
          language_id: languageId,
          name: value,
          description: input.description ?? "",
          meta_title: "",
          meta_description: "",
          meta_keyword: "",
        },
        update: {
          name: value,
          ...(languageId === languages[0] && input.description !== undefined ? { description: input.description } : {}),
          ...(languageId === languages[0] && input.metaTitle !== undefined ? { meta_title: input.metaTitle } : {}),
          ...(languageId === languages[0] && input.metaDescription !== undefined
            ? { meta_description: input.metaDescription }
            : {}),
          ...(languageId === languages[0] && input.metaKeyword !== undefined ? { meta_keyword: input.metaKeyword } : {}),
        },
      });
    }

    if (existing.parent_id !== parentId) {
      // The branch moved: every descendant's path has to be rebuilt.
      const descendants = await tx.categoryPath.findMany({
        where: { path_id: id, category_id: { not: id } },
        select: { category_id: true },
      });
      await tx.categoryPath.deleteMany({ where: { category_id: id } });
      const paths = await pathRows(id, parentId);
      await tx.categoryPath.createMany({
        data: paths.map((row) => ({ category_id: id, path_id: row.path_id, level: row.level })),
      });
      for (const descendant of descendants) {
        await tx.categoryPath.deleteMany({ where: { category_id: descendant.category_id } });
        const rebuilt = await pathRows(descendant.category_id, id);
        await tx.categoryPath.createMany({
          data: rebuilt.map((row) => ({ category_id: descendant.category_id, path_id: row.path_id, level: row.level })),
        });
      }
    }
  });
}

export async function deleteCategory(id: number): Promise<void> {
  const existing = await db.category.findUnique({ where: { category_id: id }, select: { category_id: true } });
  if (!existing) throw apiError(404, "not_found", "القسم مش موجود.");

  const children = await db.category.count({ where: { parent_id: id } });
  if (children > 0) throw apiError(409, "has_children", "القسم فيه أقسام فرعية. انقلها أو امسحها الأول.");
  const products = await db.productToCategory.count({ where: { category_id: id } });
  if (products > 0) throw apiError(409, "has_products", "القسم فيه منتجات. انقلها لقسم تاني الأول.");

  await db.$transaction([
    db.categoryDescription.deleteMany({ where: { category_id: id } }),
    db.categoryPath.deleteMany({ where: { category_id: id } }),
    db.categoryToStore.deleteMany({ where: { category_id: id } }),
    db.category.delete({ where: { category_id: id } }),
  ]);
}

export async function setCategoryImage(id: number, stored: string): Promise<void> {
  const existing = await db.category.findUnique({ where: { category_id: id }, select: { category_id: true } });
  if (!existing) throw apiError(404, "not_found", "القسم مش موجود.");
  await db.category.update({ where: { category_id: id }, data: { image: stored } });
}
