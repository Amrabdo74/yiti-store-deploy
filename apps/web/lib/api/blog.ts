import { ApiError, apiFetch } from "./client";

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

export type BlogComment = {
  id: number;
  name: string;
  date: string;
  body: string;
  replies: { id: number; name: string; date: string; body: string }[];
};

export type BlogPostDetail = BlogPostRow & {
  body: string;
  metaTitle: string;
  metaDescription: string;
  comments: BlogComment[];
  commentCount: number;
};

/** The storefront blog's list, the same posts the old store's «المدونة» shows. */
export async function listBlogPosts(
  params: { languageId?: number; lang?: string; categoryId?: number; page?: number; perPage?: number },
): Promise<{ items: BlogPostRow[]; total: number; page: number; perPage: number }> {
  return apiFetch<{ items: BlogPostRow[]; total: number; page: number; perPage: number }>("/api/blog", {
    query: { languageId: params.languageId, lang: params.lang, categoryId: params.categoryId, page: params.page, perPage: params.perPage },
  });
}

export async function listBlogCategories(params: { languageId?: number; lang?: string }): Promise<BlogCategoryRow[]> {
  const result = await apiFetch<{ items: BlogCategoryRow[] }>("/api/blog/categories", {
    query: { languageId: params.languageId, lang: params.lang },
  });
  return result.items;
}

export async function getBlogPost(
  idOrSlug: string,
  params: { languageId?: number; lang?: string },
): Promise<BlogPostDetail | null> {
  try {
    return await apiFetch<BlogPostDetail>(`/api/blog/${encodeURIComponent(idOrSlug)}`, {
      query: { languageId: params.languageId, lang: params.lang },
    });
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
}

export async function postBlogComment(
  postId: number,
  input: { name: string; email: string; comment: string; parentId?: number },
): Promise<{ commentId: number; pending: boolean }> {
  return apiFetch<{ commentId: number; pending: boolean }>(`/api/blog/${postId}/comments`, {
    method: "POST",
    body: input,
  });
}
