import { Body, Controller, Get, Param, Post, Query } from "@nestjs/common";
import { z } from "zod";
import { apiError } from "../common/errors";
import { num, str } from "../common/query";
import { parseWith } from "../common/zod";
import { addBlogComment, getBlogPost, listBlogCategories, listBlogPosts } from "../queries/blog";
import { LanguageService } from "./language.service";

/** The storefront blog: the list, one post, its categories, and posting a comment. */
@Controller("blog")
export class BlogController {
  constructor(private readonly language: LanguageService) {}

  @Get("categories")
  async categories(@Query() query: Record<string, string>) {
    const resolved = await this.language.resolve(num(query.languageId), str(query.lang));
    return { items: await listBlogCategories(resolved.id) };
  }

  @Get()
  async list(@Query() query: Record<string, string>) {
    const resolved = await this.language.resolve(num(query.languageId), str(query.lang));
    return listBlogPosts(resolved.id, {
      categoryId: num(query.categoryId),
      page: num(query.page),
      perPage: num(query.perPage),
    });
  }

  @Get(":id")
  async detail(@Param("id") id: string, @Query() query: Record<string, string>) {
    const resolved = await this.language.resolve(num(query.languageId), str(query.lang));
    const post = await getBlogPost(id, resolved.id);
    if (!post) throw apiError(404, "not_found", "المقال مش موجود.");
    return post;
  }

  @Post(":id/comments")
  async comment(@Param("id") id: string, @Body() body: unknown) {
    const postId = num(id);
    if (!postId) throw apiError(404, "not_found", "المقال مش موجود.");
    const input = parseWith(
      z.object({
        name: z.string().trim().min(2).max(256),
        email: z.string().trim().email().max(256),
        comment: z.string().trim().min(2).max(4000),
        parentId: z.coerce.number().int().min(0).default(0),
      }),
      body,
    );
    try {
      const commentId = await addBlogComment(postId, input);
      return { commentId, pending: true };
    } catch (error) {
      if (error instanceof Error && error.message === "comments_closed") {
        throw apiError(400, "comments_closed", "التعليقات مقفولة على المقال ده.");
      }
      throw apiError(404, "not_found", "المقال مش موجود.");
    }
  }
}
