import { db } from "../common/db";

/**
 * The storefront blog's admin side: the same journal3 tables the old admin's
 * blog screens write, field for field — a post row, its per-language title and
 * body with the meta fields, its categories, and its comments.
 */

export type BlogAdminRow = {
  id: number;
  title: string;
  slug: string;
  image: string;
  status: boolean;
  comments: boolean;
  sortOrder: number;
  views: number;
  dateCreated: string | null;
  categories: { id: number; name: string }[];
};

export type BlogAdminDetail = BlogAdminRow & {
  names: { languageId: number; name: string }[];
  bodies: { languageId: number; description: string }[];
  metas: {
    languageId: number;
    metaTitle: string;
    metaKeywords: string;
    metaDescription: string;
    keyword: string;
    tags: string;
  }[];
};

export type BlogAdminInput = {
  image: string;
  status: boolean;
  comments: boolean;
  sortOrder: number;
  names: { languageId: number; name: string }[];
  bodies: { languageId: number; description: string }[];
  metas: {
    languageId: number;
    metaTitle: string;
    metaKeywords: string;
    metaDescription: string;
    keyword: string;
    tags: string;
  }[];
  categoryIds: number[];
};

export async function blogRows(languageId: number): Promise<BlogAdminRow[]> {
  const [posts, descriptions, links, categories] = await Promise.all([
    db.journal3BlogPost.findMany({ orderBy: [{ date_created: "desc" }, { post_id: "desc" }], take: 300 }),
    db.journal3BlogPostDescription.findMany({ where: { language_id: languageId }, select: { post_id: true, name: true, keyword: true } }),
    db.journal3BlogPostToCategory.findMany({ select: { post_id: true, category_id: true } }),
    db.journal3BlogCategoryDescription.findMany({ select: { category_id: true, language_id: true, name: true } }),
  ]);
  const title = new Map(descriptions.map((row) => [row.post_id, row]));
  const catName = new Map<number, string>();
  for (const row of [...categories].sort((a, b) => b.language_id - a.language_id)) {
    const name = row.name?.trim();
    if (name && !catName.has(row.category_id)) catName.set(row.category_id, name);
  }
  return posts.map((post) => ({
    id: post.post_id,
    title: title.get(post.post_id)?.name ?? `#${post.post_id}`,
    slug: title.get(post.post_id)?.keyword?.trim() ?? "",
    image: post.image ?? "",
    status: post.status === true,
    comments: post.comments === true,
    sortOrder: post.sort_order ?? 0,
    views: post.views ?? 0,
    dateCreated: post.date_created ? post.date_created.toISOString() : null,
    categories: links
      .filter((link) => link.post_id === post.post_id)
      .map((link) => ({ id: link.category_id, name: catName.get(link.category_id) ?? `#${link.category_id}` })),
  }));
}

export async function blogDetail(postId: number): Promise<BlogAdminDetail | null> {
  const post = await db.journal3BlogPost.findUnique({ where: { post_id: postId } });
  if (!post) return null;
  const [descriptions, links, categories] = await Promise.all([
    db.journal3BlogPostDescription.findMany({ where: { post_id: postId } }),
    db.journal3BlogPostToCategory.findMany({ where: { post_id: postId }, select: { category_id: true } }),
    db.journal3BlogCategoryDescription.findMany({ select: { category_id: true, language_id: true, name: true } }),
  ]);
  const catName = new Map<number, string>();
  for (const row of [...categories].sort((a, b) => b.language_id - a.language_id)) {
    const name = row.name?.trim();
    if (name && !catName.has(row.category_id)) catName.set(row.category_id, name);
  }
  const first = descriptions[0];
  return {
    id: post.post_id,
    title: first?.name ?? `#${post.post_id}`,
    slug: first?.keyword?.trim() ?? "",
    image: post.image ?? "",
    status: post.status === true,
    comments: post.comments === true,
    sortOrder: post.sort_order ?? 0,
    views: post.views ?? 0,
    dateCreated: post.date_created ? post.date_created.toISOString() : null,
    categories: links.map((link) => ({ id: link.category_id, name: catName.get(link.category_id) ?? `#${link.category_id}` })),
    names: descriptions.map((row) => ({ languageId: row.language_id, name: row.name ?? "" })),
    bodies: descriptions.map((row) => ({ languageId: row.language_id, description: row.description ?? "" })),
    metas: descriptions.map((row) => ({
      languageId: row.language_id,
      metaTitle: row.meta_title ?? "",
      metaKeywords: row.meta_keywords ?? "",
      metaDescription: row.meta_description ?? "",
      keyword: row.keyword ?? "",
      tags: row.tags ?? "",
    })),
  };
}

function descriptionRows(input: BlogAdminInput) {
  return input.names.map((row) => {
    const body = input.bodies.find((entry) => entry.languageId === row.languageId);
    const meta = input.metas.find((entry) => entry.languageId === row.languageId);
    return {
      language_id: row.languageId,
      name: row.name.trim(),
      description: body?.description ?? "",
      meta_title: meta?.metaTitle ?? "",
      meta_keywords: meta?.metaKeywords ?? "",
      meta_description: meta?.metaDescription ?? "",
      keyword: meta?.keyword ?? "",
      tags: meta?.tags ?? "",
    };
  });
}

export async function createBlogPost(input: BlogAdminInput): Promise<number> {
  const rows = descriptionRows(input).filter((row) => row.name !== "");
  if (rows.length === 0) throw new Error("name_required");
  return db.$transaction(async (tx) => {
    const created = await tx.journal3BlogPost.create({
      data: {
        image: input.image,
        status: input.status,
        comments: input.comments,
        sort_order: input.sortOrder,
        date_created: new Date(),
        date_updated: new Date(),
        views: 0,
      },
      select: { post_id: true },
    });
    await tx.journal3BlogPostDescription.createMany({
      data: rows.map((row) => ({ ...row, post_id: created.post_id })),
    });
    if (input.categoryIds.length > 0) {
      await tx.journal3BlogPostToCategory.createMany({
        data: input.categoryIds.map((categoryId) => ({ post_id: created.post_id, category_id: categoryId })),
      });
    }
    return created.post_id;
  });
}

export async function updateBlogPost(postId: number, input: BlogAdminInput): Promise<boolean> {
  const exists = await db.journal3BlogPost.count({ where: { post_id: postId } });
  if (exists === 0) throw new Error("not_found");
  const rows = descriptionRows(input).filter((row) => row.name !== "");
  if (rows.length === 0) throw new Error("name_required");
  await db.$transaction(async (tx) => {
    await tx.journal3BlogPost.update({
      where: { post_id: postId },
      data: {
        image: input.image,
        status: input.status,
        comments: input.comments,
        sort_order: input.sortOrder,
        date_updated: new Date(),
      },
    });
    await tx.journal3BlogPostDescription.deleteMany({ where: { post_id: postId } });
    await tx.journal3BlogPostDescription.createMany({ data: rows.map((row) => ({ ...row, post_id: postId })) });
    await tx.journal3BlogPostToCategory.deleteMany({ where: { post_id: postId } });
    if (input.categoryIds.length > 0) {
      await tx.journal3BlogPostToCategory.createMany({
        data: input.categoryIds.map((categoryId) => ({ post_id: postId, category_id: categoryId })),
      });
    }
  });
  return true;
}

export async function deleteBlogPost(postId: number): Promise<boolean> {
  await db.$transaction(async (tx) => {
    await tx.journal3BlogPostDescription.deleteMany({ where: { post_id: postId } });
    await tx.journal3BlogPostToCategory.deleteMany({ where: { post_id: postId } });
    await db.journal3BlogComments.deleteMany({ where: { post_id: postId } });
    await tx.journal3BlogPost.delete({ where: { post_id: postId } });
  });
  return true;
}

/** The categories a post can be filed under, named the way the storefront names them. */
export async function blogCategoryOptions(): Promise<{ id: number; name: string }[]> {
  const rows = await db.journal3BlogCategoryDescription.findMany({
    select: { category_id: true, language_id: true, name: true },
  });
  const map = new Map<number, string>();
  for (const row of [...rows].sort((a, b) => b.language_id - a.language_id)) {
    const name = row.name?.trim();
    if (name && !map.has(row.category_id)) map.set(row.category_id, name);
  }
  return [...map.entries()].map(([id, name]) => ({ id, name }));
}
