import { Controller, Get, Param, Res } from "@nestjs/common";
import type { Response } from "express";
import { createReadStream, existsSync } from "node:fs";
import { apiError } from "./common/errors";
import { localFile } from "./admin/media";

const CONTENT_TYPES: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".gif": "image/gif",
};

/**
 * The pictures the dashboard uploaded.
 *
 * Only files that are already on this server are served; the store's own
 * catalogue keeps loading its pictures from the address its rows already carry,
 * so nothing is copied from the old store. A path that is not a file here is a
 * plain 404, and a path that tries to climb out of the upload folder is
 * refused before anything is opened.
 */
@Controller("uploads")
export class MediaController {
  @Get("*path")
  serve(@Param("path") raw: string | string[], @Res() response: Response) {
    const path = Array.isArray(raw) ? raw.join("/") : raw;
    const file = localFile(path);
    if (!file || !existsSync(file)) throw apiError(404, "not_found", "الصورة مش موجودة.");

    const type = CONTENT_TYPES[file.slice(file.lastIndexOf(".")).toLowerCase()] ?? "application/octet-stream";
    response.setHeader("content-type", type);
    response.setHeader("cache-control", "public, max-age=31536000, immutable");
    return createReadStream(file).pipe(response);
  }
}
