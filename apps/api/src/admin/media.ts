import { createWriteStream, existsSync, mkdirSync, statSync } from "node:fs";
import { dirname, join, normalize, sep } from "node:path";
import { pipeline } from "node:stream/promises";
import { Readable } from "node:stream";
import { db } from "../common/db";
import { UPLOAD_DIR } from "./product-images";

/**
 * The store's pictures, served from this server.
 *
 * The old catalogue keeps every picture as a path relative to its own image
 * folder ("catalog/seller/product.jpg"). Those files are pulled here once and
 * then served from /uploads, so the storefront never loads anything from the
 * old domain and nothing in the database has to be rewritten: the same path
 * simply resolves to a local file.
 */
export const LEGACY_ORIGIN = (process.env.LEGACY_IMAGE_ORIGIN ?? "https://yitistore.com").replace(/\/+$/, "");

/** The local file for a catalogue path, or null when the path escapes the upload folder. */
export function localFile(path: string): string | null {
  const clean = path.replace(/^\/+/, "");
  if (clean === "" || clean.includes("..")) return null;
  const root = normalize(UPLOAD_DIR);
  const target = normalize(join(root, clean));
  if (!target.startsWith(root + sep)) return null;
  return target;
}

export function hasLocal(path: string): boolean {
  const file = localFile(path);
  return file !== null && existsSync(file);
}

/**
 * Downloads one catalogue picture into the upload folder.
 *
 * Returns "exists" when it was already there, "saved" when it just arrived and
 * "failed" with the reason. Nothing is written for a response that is not an
 * image, so a wrong path never leaves an HTML error page in place of a picture.
 */
export async function fetchOne(path: string): Promise<"exists" | "saved" | "failed"> {
  const file = localFile(path);
  if (!file) return "failed";
  if (existsSync(file) && statSync(file).size > 0) return "exists";

  const url = `${LEGACY_ORIGIN}/image/${path.replace(/^\/+/, "")}`;
  let response: Response;
  try {
    response = await fetch(url, {
      headers: { accept: "image/*", referer: `${LEGACY_ORIGIN}/` },
      signal: AbortSignal.timeout(20_000),
    });
  } catch {
    return "failed";
  }
  if (!response.ok || !response.body) return "failed";
  const type = response.headers.get("content-type") ?? "";
  if (!type.startsWith("image/")) return "failed";

  mkdirSync(dirname(file), { recursive: true });
  try {
    await pipeline(Readable.fromWeb(response.body as never), createWriteStream(file));
  } catch {
    return "failed";
  }
  return "saved";
}

export type ImportResult = {
  processed: number;
  saved: number;
  existed: number;
  failed: { productId: number; path: string }[];
  nextAfter: number;
};

/**
 * Imports one page of the catalogue's pictures.
 *
 * It walks the products in id order so the work can be run in batches: the
 * caller passes the last id it saw and gets the next one back. A picture that
 * fails is reported by product and path instead of stopping the run.
 */
export async function importBatch(after: number, limit: number): Promise<ImportResult> {
  const products = await db.product.findMany({
    where: { product_id: { gt: after } },
    orderBy: { product_id: "asc" },
    take: Math.min(Math.max(limit, 1), 50),
    select: {
      product_id: true,
      image: true,
      productImages: { select: { image: true } },
    },
  });

  const result: ImportResult = { processed: 0, saved: 0, existed: 0, failed: [], nextAfter: after };

  for (const product of products) {
    result.processed += 1;
    result.nextAfter = product.product_id;
    const paths = new Set<string>();
    if (product.image) paths.add(product.image);
    for (const image of product.productImages) if (image.image) paths.add(image.image);
    for (const path of paths) {
      const outcome = await fetchOne(path);
      if (outcome === "saved") result.saved += 1;
      else if (outcome === "exists") result.existed += 1;
      else result.failed.push({ productId: product.product_id, path });
    }
  }

  return result;
}

/** How much of the catalogue is already here. */
export async function mediaStats(): Promise<{ total: number; local: number }> {
  const rows = await db.productImage.findMany({ select: { image: true } });
  const mains = await db.product.findMany({ select: { image: true } });
  const paths = new Set<string>();
  for (const row of rows) if (row.image) paths.add(row.image);
  for (const row of mains) if (row.image) paths.add(row.image);
  let local = 0;
  for (const path of paths) if (hasLocal(path)) local += 1;
  return { total: paths.size, local };
}
