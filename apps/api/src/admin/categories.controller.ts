import { Body, Controller, Get, Headers, Param, Post, UploadedFile, UseGuards, UseInterceptors } from "@nestjs/common";
import { AdminPermissionGuard } from "./admin.guard";
import { FileInterceptor } from "@nestjs/platform-express";
import { apiError } from "../common/errors";
import { dbWritesEnabled } from "../common/flags";
import { readAdminToken } from "../auth/token";
import { getAdminById } from "../queries/admin";
import { createCategory, deleteCategory, categoryRows, setCategoryImage, updateCategory, type CategoryInput } from "./categories";
import { MAX_IMAGE_BYTES, saveImage } from "./product-images";

type UploadedFile = { mimetype: string; size: number; buffer: Buffer };

/**
 * The category tree, edited from the dashboard.
 *
 * Reading is one call that returns the tree in order; writing is split into the
 * three things a category actually is (the row, its names, its place), so a
 * mistake on the screen cannot leave a half-written branch behind.
 */
@UseGuards(AdminPermissionGuard)
@Controller("admin/categories")
export class CategoriesController {
  private async guard(token: string | undefined): Promise<void> {
    const adminId = readAdminToken(token);
    if (adminId === null) throw apiError(401, "unauthenticated", "سجّل الدخول.");
    if (!(await getAdminById(adminId))) throw apiError(401, "unauthenticated", "سجّل الدخول.");
  }

  private async guardWrite(token: string | undefined): Promise<void> {
    await this.guard(token);
    if (!dbWritesEnabled()) throw apiError(403, "writes_disabled", "تعديل الأقسام متوقف في البيئة دي.");
  }

  private id(value: string): number {
    const parsed = Number(value);
    if (!Number.isInteger(parsed) || parsed <= 0) throw apiError(400, "invalid_id", "رقم غير صحيح.");
    return parsed;
  }

  @Get("tree")
  async tree(@Headers("authorization") authorization?: string) {
    const token = tokenOf(authorization);
    await this.guard(token);
    const language = await dbLanguage();
    return { rows: await categoryRows(language) };
  }

  @Post()
  async create(@Headers("authorization") authorization: string | undefined, @Body() body: unknown) {
    await this.guardWrite(tokenOf(authorization));
    const id = await createCategory(input(body));
    return { ok: true, id };
  }

  @Post(":id")
  async update(
    @Headers("authorization") authorization: string | undefined,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    await this.guardWrite(tokenOf(authorization));
    await updateCategory(this.id(id), input(body));
    return { ok: true };
  }

  @Post(":id/delete")
  async remove(@Headers("authorization") authorization: string | undefined, @Param("id") id: string) {
    await this.guardWrite(tokenOf(authorization));
    await deleteCategory(this.id(id));
    return { ok: true };
  }

  @Post(":id/image")
  @UseInterceptors(FileInterceptor("image", { limits: { fileSize: MAX_IMAGE_BYTES } }))
  async image(
    @Headers("authorization") authorization: string | undefined,
    @Param("id") id: string,
    @UploadedFile() file: UploadedFile | undefined,
  ) {
    await this.guardWrite(tokenOf(authorization));
    if (!file) throw apiError(400, "invalid_image", "مفيش صورة مرفوعة.");
    const stored = saveImage(file, "categories");
    await setCategoryImage(this.id(id), stored.path);
    return { ok: true, image: stored.path };
  }
}

function tokenOf(authorization: string | undefined): string | undefined {
  return authorization?.startsWith("Bearer ") ? authorization.slice("Bearer ".length).trim() : undefined;
}

function input(body: unknown): CategoryInput {
  const raw = (body ?? {}) as Record<string, unknown>;
  return {
    name: String(raw.name ?? ""),
    description: String(raw.description ?? ""),
    parentId: Number(raw.parentId ?? 0),
    sortOrder: Number(raw.sortOrder ?? 0),
    status: raw.status === true || raw.status === "1" || raw.status === 1,
    translations: (raw.translations ?? undefined) as Record<string, string> | undefined,
  };
}

/** The store's default language, the one the screen is written in. */
async function dbLanguage(): Promise<number> {
  const { db } = await import("../common/db");
  const row = await db.language.findFirst({ where: { status: true }, orderBy: { sort_order: "asc" }, select: { language_id: true } });
  return row?.language_id ?? 1;
}
