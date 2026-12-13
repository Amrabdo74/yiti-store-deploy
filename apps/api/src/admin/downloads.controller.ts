import { Body, Controller, Delete, Get, Headers, Param, Post, Res, UploadedFile, UseGuards, UseInterceptors } from "@nestjs/common";
import { AdminPermissionGuard } from "./admin.guard";
import { FileInterceptor } from "@nestjs/platform-express";
import type { Response } from "express";
import { createReadStream } from "node:fs";
import { apiError } from "../common/errors";
import { dbWritesEnabled } from "../common/flags";
import { readAdminToken } from "../auth/token";
import { getAdminById } from "../queries/admin";
import {
  createDownload,
  deleteDownload,
  downloadFile,
  downloadRows,
  MAX_DOWNLOAD_BYTES,
  updateDownload,
} from "./downloads";

type UploadedDownload = { originalname?: string; mimetype: string; size: number; buffer: Buffer };

/**
 * The downloadable files, managed from the dashboard.
 *
 * Every route here needs a signed-in admin and is refused when the database
 * writes are switched off for this environment. The file itself is only handed
 * out by the last route, after that check, so a download has no public address.
 */
@UseGuards(AdminPermissionGuard)
@Controller("admin/downloads")
export class DownloadsController {
  @Get()
  async list(@Headers("authorization") authorization: string | undefined) {
    await this.guardWith(authorization, false);
    return downloadRows();
  }

  @Post()
  @UseInterceptors(FileInterceptor("file", { limits: { fileSize: MAX_DOWNLOAD_BYTES } }))
  async create(
    @Headers("authorization") authorization: string | undefined,
    @Body() body: Record<string, string | undefined>,
    @UploadedFile() file: UploadedDownload | undefined,
  ) {
    await this.guardWith(authorization, true);
    const id = await createDownload({
      file,
      nameAr: String(body.nameAr ?? ""),
      nameEn: String(body.nameEn ?? ""),
      mask: String(body.mask ?? ""),
    });
    return { ok: true, id };
  }

  @Post(":id")
  @UseInterceptors(FileInterceptor("file", { limits: { fileSize: MAX_DOWNLOAD_BYTES } }))
  async update(
    @Headers("authorization") authorization: string | undefined,
    @Param("id") id: string,
    @Body() body: Record<string, string | undefined>,
    @UploadedFile() file: UploadedDownload | undefined,
  ) {
    await this.guardWith(authorization, true);
    await updateDownload({
      id: this.id(id),
      file,
      nameAr: String(body.nameAr ?? ""),
      nameEn: String(body.nameEn ?? ""),
      mask: String(body.mask ?? ""),
    });
    return { ok: true };
  }

  @Delete(":id")
  async remove(@Headers("authorization") authorization: string | undefined, @Param("id") id: string) {
    await this.guardWith(authorization, true);
    await deleteDownload(this.id(id));
    return { ok: true };
  }

  /** The one way the bytes leave the server: an admin asked, and was let in. */
  @Get(":id/file")
  async file(
    @Headers("authorization") authorization: string | undefined,
    @Param("id") id: string,
    @Res() response: Response,
  ) {
    await this.guardWith(authorization, false);
    const download = await downloadFile(this.id(id));
    const name = download.mask.trim() === "" ? download.name : download.mask;
    response.setHeader("content-type", "application/octet-stream");
    response.setHeader("content-disposition", `attachment; filename="${safeName(name)}"`);
    response.setHeader("cache-control", "private, no-store");
    return createReadStream(download.path).pipe(response);
  }

  private async guardWith(authorization: string | undefined, write: boolean): Promise<void> {
    const adminId = readAdminToken(tokenOf(authorization));
    if (adminId === null) throw apiError(401, "unauthenticated", "سجّل الدخول.");
    const admin = await getAdminById(adminId);
    if (!admin) throw apiError(401, "unauthenticated", "سجّل الدخول.");
    if (write && !dbWritesEnabled()) throw apiError(403, "writes_disabled", "تعديل الملفات متوقف في البيئة دي.");
  }

  private id(value: string): number {
    const parsed = Number(value);
    if (!Number.isInteger(parsed) || parsed <= 0) throw apiError(400, "invalid_id", "رقم غير صحيح.");
    return parsed;
  }
}

function tokenOf(authorization: string | undefined): string | undefined {
  return authorization?.startsWith("Bearer ") ? authorization.slice("Bearer ".length).trim() : undefined;
}

/** A download name that is safe inside a header: no quotes, no newlines. */
function safeName(name: string): string {
  return name.replace(/[^\p{L}\p{N}._ -]/gu, "_").slice(0, 120) || "download";
}
