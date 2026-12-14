import { db } from "../common/db";

/**
 * The storefront blog, read from the same journal3 tables the old store's
 * «المدونة» reads: posts, their per-language titles and bodies, the categories
 * they are filed under, and the comments a visitor left (approved ones only).
 */


/**
 * A blog category's name in the language being browsed.
 *
 * The blog tables came over from the old store, which filed its Arabic category
 * names under a language id this shop no longer has (4, against our ar = 2). When
 * the requested language has no row, the newest non-empty description is used, so
 * Arabic readers still see the Arabic name instead of a blank.
 */
function categoryNames(rows: { category_id: number; language_id: number; name: string | null }[], languageId: number) {
  const map = new Map<number, string>();
  const sorted = [...rows].sort((a, b) => b.language_id - a.language_id);
  for (const row of sorted) {
    const name = row.name?.trim();
    if (!name) continue;
    if (row.language_id === languageId) map.set(row.category_id, name);
    else if (!map.has(row.category_id)) map.set(row.category_id, name);
  }
  for (const row of sorted) {
    const name = row.name?.trim();
    if (name && row.language_id === languageId) map.set(row.category_id, name);
  }
  return map;
}

export type BlogPostRow = {
  id: number;
  title: string;
  excerpt: string;
  image: string;
  slug: string;
  date: string;
  views: number;
  categories: { id: number; name: string }[];
};

export type BlogCategoryRow = { id: number; name: string; count: number };

function plainText(html: string | null, limit: number): string {
  const text = (html ?? "")
    // The post bodies carry the theme's own <style> blocks; their CSS is not part
    // of what the writer said, so it is dropped before the text is shortened.
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
  return text.length > limit ? `${text.slice(0, limit)}…` : text;
}

/** The categories the blog files its posts under, with how many posts each holds. */
export async function listBlogCategories(languageId: number): Promise<BlogCategoryRow[]> {
  const [categories, names, links] = await Promise.all([
    db.journal3BlogCategory.findMany({ select: { category_id: true }, orderBy: { category_id: "asc" } }),
    db.journal3BlogCategoryDescription.findMany({
      select: { category_id: true, language_id: true, name: true },
    }),
    db.journal3BlogPostToCategory.findMany({ select: { category_id: true, post_id: true } }),
  ]);
  const nameMap = categoryNames(names, languageId);
  const counts = new Map<number, number>();
  for (const link of links) counts.set(link.category_id, (counts.get(link.category_id) ?? 0) + 1);
  return categories
    .map((row) => ({ id: row.category_id, name: nameMap.get(row.category_id) ?? `#${row.category_id}`, count: counts.get(row.category_id) ?? 0 }))
    .filter((row) => row.count > 0);
}

/** Published posts, newest first, optionally narrowed to one category. */
export async function listBlogPosts(
  languageId: number,
  options: { categoryId?: number; page?: number; perPage?: number } = {},
): Promise<{ items: BlogPostRow[]; total: number; page: number; perPage: number }> {
  const page = Math.max(1, options.page ?? 1);
  const perPage = Math.min(50, Math.max(1, options.perPage ?? 12));

  let postIds: number[] | undefined;
  if (options.categoryId) {
    const links = await db.journal3BlogPostToCategory.findMany({
      where: { category_id: options.categoryId },
      select: { post_id: true },
    });
    postIds = links.map((row) => row.post_id);
    if (postIds.length === 0) return { items: [], total: 0, page, perPage };
  }

  const where = {
    status: true,
    ...(postIds ? { post_id: { in: postIds } } : {}),
  };

  const [posts, total, descriptions, categories, names, links] = await Promise.all([
    db.journal3BlogPost.findMany({
      where,
      orderBy: [{ date_created: "desc" }, { post_id: "desc" }],
      skip: (page - 1) * perPage,
      take: perPage,
      select: { post_id: true, image: true, date_created: true, views: true },
    }),
    db.journal3BlogPost.count({ where }),
    db.journal3BlogPostDescription.findMany({
      where: { language_id: languageId },
      select: { post_id: true, name: true, description: true, keyword: true },
    }),
    db.journal3BlogCategory.findMany({ select: { category_id: true } }),
    db.journal3BlogCategoryDescription.findMany({
      select: { category_id: true, language_id: true, name: true },
    }),
    db.journal3BlogPostToCategory.findMany({ select: { post_id: true, category_id: true } }),
  ]);

  const descriptionMap = new Map(descriptions.map((row) => [row.post_id, row]));
  const categoryName = categoryNames(names, languageId);
  const knownCategory = new Set(categories.map((row) => row.category_id));

  return {
    total,
    page,
    perPage,
    items: posts.map((post) => {
      const description = descriptionMap.get(post.post_id);
      return {
        id: post.post_id,
        title: description?.name ?? `#${post.post_id}`,
        excerpt: plainText(description?.description ?? "", 180),
        image: post.image ?? "",
        slug: description?.keyword?.trim() || String(post.post_id),
        date: (post.date_created ?? new Date()).toISOString(),
        views: post.views ?? 0,
        categories: links
          .filter((link) => link.post_id === post.post_id && knownCategory.has(link.category_id))
          .map((link) => ({ id: link.category_id, name: categoryName.get(link.category_id) ?? `#${link.category_id}` })),
      };
    }),
  };
}

/** How many top-level comments one page of a post shows; the old store pages them too. */
export const COMMENT_PAGE_SIZE = 20;

export type BlogPostDetail = BlogPostRow & {
  body: string;
  metaTitle: string;
  metaDescription: string;
  comments: { id: number; name: string; date: string; body: string; replies: { id: number; name: string; date: string; body: string }[] }[];
  commentCount: number;
};

/** One published post, found by its SEO keyword or its id, with its approved comments. */
export async function getBlogPost(idOrSlug: string, languageId: number): Promise<BlogPostDetail | null> {
  const asNumber = Number(idOrSlug);
  const description = Number.isInteger(asNumber) && asNumber > 0
    ? await db.journal3BlogPostDescription.findFirst({ where: { post_id: asNumber, language_id: languageId } })
    : await db.journal3BlogPostDescription.findFirst({ where: { keyword: idOrSlug, language_id: languageId } });
  if (!description) return null;

  const post = await db.journal3BlogPost.findFirst({ where: { post_id: description.post_id, status: true } });
  if (!post) return null;

  const [categoryLinks, categoryNameRows, comments] = await Promise.all([
    db.journal3BlogPostToCategory.findMany({ where: { post_id: post.post_id }, select: { category_id: true } }),
    db.journal3BlogCategoryDescription.findMany({ select: { category_id: true, language_id: true, name: true } }),
    db.journal3BlogComments.findMany({
      where: { post_id: post.post_id, status: true },
      orderBy: { date: "desc" },
      take: COMMENT_PAGE_SIZE * 4,
      select: { comment_id: true, parent_id: true, name: true, comment: true, date: true },
    }),
  ]);

  const nameMap = categoryNames(categoryNameRows, languageId);
  const shape = (row: { comment_id: number; name: string | null; comment: string | null; date: Date | null }) => ({
    id: row.comment_id,
    name: row.name?.trim() || "زائر",
    date: (row.date ?? new Date()).toISOString(),
    body: plainText(row.comment ?? "", 4000),
  });
  const roots = comments
    .filter((row) => !row.parent_id || row.parent_id === 0)
    .slice(0, COMMENT_PAGE_SIZE);
  const repliesFor = (id: number) => comments.filter((row) => row.parent_id === id).map(shape);

  return {
    id: post.post_id,
    title: description.name ?? `#${post.post_id}`,
    excerpt: plainText(description.description ?? "", 180),
    body: description.description ?? "",
    image: post.image ?? "",
    slug: description.keyword?.trim() || String(post.post_id),
    date: (post.date_created ?? new Date()).toISOString(),
    views: post.views ?? 0,
    metaTitle: description.meta_title ?? "",
    metaDescription: description.meta_description ?? "",
    categories: categoryLinks.map((link) => ({
      id: link.category_id,
      name: nameMap.get(link.category_id) ?? `#${link.category_id}`,
    })),
    comments: roots.map((row) => ({ ...shape(row), replies: repliesFor(row.comment_id) })).reverse(),
    commentCount: await db.journal3BlogComments.count({ where: { post_id: post.post_id, status: true } }),
  };
}

/**
 * A visitor's comment, stored the way the old store stores it: waiting for
 * approval, so nothing appears on the page until an admin publishes it.
 */
export async function addBlogComment(
  postId: number,
  input: { name: string; email: string; comment: string; parentId?: number },
): Promise<number> {
  const post = await db.journal3BlogPost.findFirst({ where: { post_id: postId, status: true }, select: { post_id: true, comments: true } });
  if (!post) throw new Error("post_not_found");
  if (post.comments === false) throw new Error("comments_closed");
  const created = await db.journal3BlogComments.create({
    data: {
      post_id: postId,
      parent_id: input.parentId && input.parentId > 0 ? input.parentId : null,
      name: input.name,
      email: input.email,
      comment: input.comment,
      status: false,
      date: new Date(),
    },
    select: { comment_id: true },
  });
  return created.comment_id;
}
