import { Controller, Get, Header, Headers, Param, Post, Body, Res } from "@nestjs/common";
import type { Response } from "express";
import { createReadStream, existsSync } from "node:fs";
import { apiError } from "./common/errors";
import { dbWritesEnabled } from "./common/flags";
import { readAdminToken } from "./auth/token";
import { getAdminById } from "./queries/admin";
import { fetchOne, importBatch, localFile, mediaStats } from "./admin/media";

/**
 * The catalogue's pictures, on the store's own server.
 *
 * A picture is served from the upload folder. If it is not there yet it is
 * pulled from the old store once and kept, so a page never waits for a bulk
 * import and no page depends on the old domain afterwards.
 */
const CONTENT_TYPES: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".gif": "image/gif",
};

@Controller("uploads")
export class MediaController {
  @Get("*path")
  async serve(@Param("path") raw: string | string[], @Res() response: Response) {
    const path = Array.isArray(raw) ? raw.join("/") : raw;
    let file = localFile(path);
    if (!file) throw apiError(400, "invalid_path", "مسار غير صحيح.");

    if (!existsSync(file)) {
      const outcome = await fetchOne(path);
      if (outcome === "failed") throw apiError(404, "not_found", "الصورة مش موجودة.");
      file = localFile(path) as string;
    }

    const type = CONTENT_TYPES[file.slice(file.lastIndexOf(".")).toLowerCase()] ?? "application/octet-stream";
    response.setHeader("content-type", type);
    response.setHeader("cache-control", "public, max-age=31536000, immutable");
    return createReadStream(file).pipe(response);
  }
}

/** The bulk import, run in pages from the dashboard or a script. */
@Controller("api/admin/media")
export class MediaAdminController {
  private async guard(token: string | undefined): Promise<void> {
    const adminId = readAdminToken(token);
    if (adminId === null) throw apiError(401, "unauthenticated", "سجّل الدخول.");
    if (!(await getAdminById(adminId))) throw apiError(401, "unauthenticated", "سجّل الدخول.");
    if (!dbWritesEnabled()) throw apiError(403, "writes_disabled", "التعديل متوقف في البيئة دي.");
  }

  @Post("import")
  async run(
    @Headers("authorization") authorization: string | undefined,
    @Body() body: { after?: number; limit?: number },
  ) {
    const token = authorization?.startsWith("Bearer ") ? authorization.slice(7).trim() : undefined;
    await this.guard(token);
    const after = Number(body?.after ?? 0);
    const limit = Number(body?.limit ?? 25);
    return importBatch(Number.isInteger(after) ? after : 0, Number.isInteger(limit) ? limit : 25);
  }

  @Get("stats")
  async stats(@Headers("authorization") authorization: string | undefined) {
    const token = authorization?.startsWith("Bearer ") ? authorization.slice(7).trim() : undefined;
    await this.guard(token);
    return mediaStats();
  }
}
