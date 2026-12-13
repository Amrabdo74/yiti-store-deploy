import { Body, Controller, Delete, Headers, Param, Post, UploadedFiles, UseGuards, UseInterceptors } from "@nestjs/common";
import { AdminPermissionGuard } from "./admin.guard";
import { FilesInterceptor } from "@nestjs/platform-express";
import { apiError } from "../common/errors";
import { dbWritesEnabled } from "../common/flags";
import { readAdminToken } from "../auth/token";
import { getAdminById } from "../queries/admin";
import { addImages, deleteImage, MAX_IMAGE_BYTES, reorderImages, setPrimaryImage } from "./product-images";

type UploadedFile = { mimetype: string; size: number; buffer: Buffer };

/**
 * The product gallery the dashboard edits.
 *
 * Every route here is the store owner's own work on their own catalogue, so it
 * needs a signed-in admin and it is refused outright when the database writes
 * are switched off for this environment.
 */
@UseGuards(AdminPermissionGuard)
@Controller("admin/products/:id/images")
export class ProductImagesController {
  private async guard(token: string | undefined): Promise<number> {
    const adminId = readAdminToken(token);
    if (adminId === null) throw apiError(401, "unauthenticated", "سجّل الدخول.");
    const admin = await getAdminById(adminId);
    if (!admin) throw apiError(401, "unauthenticated", "سجّل الدخول.");
    if (!dbWritesEnabled()) throw apiError(403, "writes_disabled", "تعديل المنتجات متوقف في البيئة دي.");
    return adminId;
  }

  private id(value: string): number {
    const parsed = Number(value);
    if (!Number.isInteger(parsed) || parsed <= 0) throw apiError(400, "invalid_id", "رقم غير صحيح.");
    return parsed;
  }

  @Post()
  @UseInterceptors(FilesInterceptor("images", 10, { limits: { fileSize: MAX_IMAGE_BYTES } }))
  async upload(
    @Headers("authorization") authorization: string | undefined,
    @Param("id") id: string,
    @UploadedFiles() files: UploadedFile[] | undefined,
  ) {
    await this.guard(tokenOf(authorization));
    await addImages(this.id(id), files ?? []);
    return { ok: true };
  }

  @Post(":imageId/primary")
  async primary(
    @Headers("authorization") authorization: string | undefined,
    @Param("id") id: string,
    @Param("imageId") imageId: string,
  ) {
    await this.guard(tokenOf(authorization));
    await setPrimaryImage(this.id(id), this.id(imageId));
    return { ok: true };
  }

  @Post("order")
  async order(
    @Headers("authorization") authorization: string | undefined,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    await this.guard(tokenOf(authorization));
    const ids = (body as { ids?: unknown })?.ids;
    if (!Array.isArray(ids) || ids.some((value) => !Number.isInteger(Number(value)))) {
      throw apiError(400, "invalid_order", "الترتيب المرسل غير صحيح.");
    }
    await reorderImages(this.id(id), ids.map((value) => Number(value)));
    return { ok: true };
  }

  @Delete(":imageId")
  async remove(
    @Headers("authorization") authorization: string | undefined,
    @Param("id") id: string,
    @Param("imageId") imageId: string,
  ) {
    await this.guard(tokenOf(authorization));
    await deleteImage(this.id(id), this.id(imageId));
    return { ok: true };
  }
}

function tokenOf(authorization: string | undefined): string | undefined {
  return authorization?.startsWith("Bearer ") ? authorization.slice("Bearer ".length).trim() : undefined;
}
