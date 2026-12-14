import { Body, Controller, Delete, Get, Headers, Param, Post, Query, UseGuards } from "@nestjs/common";
import { AdminPermissionGuard } from "./admin.guard";
import { apiError } from "../common/errors";
import { dbWritesEnabled } from "../common/flags";
import { readAdminToken } from "../auth/token";
import { getAdminById } from "../queries/admin";
import { LanguageService } from "../catalog/language.service";
import { num, str } from "../common/query";
import {
  blogCategoryOptions,
  blogDetail,
  blogRows,
  createBlogPost,
  deleteBlogPost,
  updateBlogPost,
  type BlogAdminInput,
} from "./blog";

/** The storefront blog's admin screens: the post list, one post, and its edits. */
@UseGuards(AdminPermissionGuard)
@Controller("admin/blog")
export class AdminBlogController {
  constructor(private readonly language: LanguageService) {}

  private async guard(token: string | undefined, write: boolean): Promise<void> {
    const adminId = readAdminToken(token);
    if (adminId === null) throw apiError(401, "unauthenticated", "سجّل الدخول.");
    if (!(await getAdminById(adminId))) throw apiError(401, "unauthenticated", "سجّل الدخول.");
    if (write && !dbWritesEnabled()) throw apiError(403, "writes_disabled", "تعديل المدونة متوقف في البيئة دي.");
  }

  private input(body: unknown): BlogAdminInput {
    const raw = (body ?? {}) as Record<string, unknown>;
    const names = Array.isArray(raw.names) ? (raw.names as BlogAdminInput["names"]) : [];
    return {
      image: String(raw.image ?? ""),
      status: raw.status === true || raw.status === "true",
      comments: raw.comments === true || raw.comments === "true",
      sortOrder: Number(raw.sortOrder ?? 0) || 0,
      names,
      bodies: Array.isArray(raw.bodies) ? (raw.bodies as BlogAdminInput["bodies"]) : [],
      metas: Array.isArray(raw.metas) ? (raw.metas as BlogAdminInput["metas"]) : [],
      categoryIds: Array.isArray(raw.categoryIds) ? (raw.categoryIds as number[]).map(Number).filter((id) => Number.isInteger(id) && id > 0) : [],
    };
  }

  @Get()
  async list(@Headers("authorization") authorization: string | undefined, @Query() query: Record<string, string>) {
    await this.guard(tokenOf(authorization), false);
    const resolved = await this.language.resolve(num(query.languageId), str(query.lang));
    return { rows: await blogRows(resolved.id), categories: await blogCategoryOptions() };
  }

  @Get(":id")
  async detail(@Headers("authorization") authorization: string | undefined, @Param("id") id: string) {
    await this.guard(tokenOf(authorization), false);
    const postId = num(id);
    if (!postId) throw apiError(404, "not_found", "المقال مش موجود.");
    const post = await blogDetail(postId);
    if (!post) throw apiError(404, "not_found", "المقال مش موجود.");
    return { post, categories: await blogCategoryOptions() };
  }

  @Post()
  async create(@Headers("authorization") authorization: string | undefined, @Body() body: unknown) {
    await this.guard(tokenOf(authorization), true);
    try {
      return { ok: true, id: await createBlogPost(this.input(body)) };
    } catch (error) {
      if (error instanceof Error && error.message === "name_required") {
        throw apiError(400, "name_required", "اسم المقال مطلوب.");
      }
      throw error;
    }
  }

  @Post(":id")
  async update(@Headers("authorization") authorization: string | undefined, @Param("id") id: string, @Body() body: unknown) {
    await this.guard(tokenOf(authorization), true);
    const postId = num(id);
    if (!postId) throw apiError(404, "not_found", "المقال مش موجود.");
    try {
      return { ok: await updateBlogPost(postId, this.input(body)) };
    } catch (error) {
      if (error instanceof Error && error.message === "name_required") {
        throw apiError(400, "name_required", "اسم المقال مطلوب.");
      }
      throw apiError(404, "not_found", "المقال مش موجود.");
    }
  }

  @Delete(":id")
  async remove(@Headers("authorization") authorization: string | undefined, @Param("id") id: string) {
    await this.guard(tokenOf(authorization), true);
    const postId = num(id);
    if (!postId) throw apiError(404, "not_found", "المقال مش موجود.");
    return { ok: await deleteBlogPost(postId) };
  }
}

function tokenOf(header: string | undefined): string | undefined {
  if (!header) return undefined;
  const match = /^Bearer\s+(.+)$/i.exec(header.trim());
  return match ? match[1] : header.trim();
}
