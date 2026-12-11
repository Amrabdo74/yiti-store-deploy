import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join, normalize } from "node:path";
import { randomUUID } from "node:crypto";
import { db } from "../common/db";
import { apiError } from "../common/errors";

/**
 * Product images.
 *
 * The store keeps a product's pictures as rows in oc_product_image (the path in
 * `image`, the display order in `sort_order`) and the one that is shown first in
 * oc_product.image, exactly like the old admin does. The bytes live on this
 * server under UPLOAD_DIR and are served at /uploads, so a picture added here is
 * readable by the storefront with no extra service.
 *
 * Nothing is ever written over a picture the old store already had: an upload
 * always gets a new file name, and a delete only removes files this endpoint
 * created (paths under uploads/).
 */
/**
 * Where the store's pictures live.
 *
 * The host keeps a folder outside the release directory, because a release is
 * replaced on every deploy and anything written inside it would be lost. The
 * panel refuses new environment variables past its own limit, so the path is
 * the default here and an environment variable can still override it.
 */
export const UPLOAD_DIR = (process.env.UPLOAD_DIR ?? "/home/u278707806/uploads").replace(/\/+$/, "");
const UPLOAD_PREFIX = "uploads/";

const ALLOWED = new Map<string, string>([
  ["image/jpeg", ".jpg"],
  ["image/gif", ".gif"],
  ["image/png", ".png"],
  ["image/webp", ".webp"],
  ["image/avif", ".avif"],
]);

export const MAX_IMAGE_BYTES = 6 * 1024 * 1024;

/** The absolute directory a stored path lives in, or null when it is not ours. */
function localPath(stored: string): string | null {
  if (!stored.startsWith(UPLOAD_PREFIX)) return null;
  const rest = stored.slice(UPLOAD_PREFIX.length);
  if (rest === "" || rest.includes("..")) return null;
  return join(UPLOAD_DIR, UPLOAD_PREFIX, rest);
}

export function ensureUploadDir(): void {
  const dir = join(UPLOAD_DIR, UPLOAD_PREFIX, "products");
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
}

export type StoredImage = { path: string; url: string };

/** Saves one uploaded picture and returns the path to store in the database. */
export function saveImage(file: { mimetype: string; size: number; buffer: Buffer }, folder = "products"): StoredImage {
  const ext = ALLOWED.get(file.mimetype);
  if (!ext) throw apiError(400, "invalid_image", "الصورة لازم تكون JPG أو PNG أو WebP أو AVIF.");
  if (file.size > MAX_IMAGE_BYTES) throw apiError(400, "image_too_large", "حجم الصورة أكبر من ٦ ميجا.");
  if (file.size === 0) throw apiError(400, "invalid_image", "الملف فاضي.");

  ensureUploadDir();
  const dir = join(UPLOAD_DIR, "uploads", folder);
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
  const name = `${randomUUID()}${ext}`;
  const path = join(dir, name);
  // The file is already in memory, so it is written before the row is created.
  writeFileSync(path, file.buffer);
  const stored = `uploads/${folder}/${name}`;
  return { path: stored, url: `/uploads/${folder}/${name}` };
}

export function removeImageFile(stored: string | null): void {
  if (!stored) return;
  const path = localPath(stored);
  if (!path) return;
  const safe = normalize(path);
  if (!safe.startsWith(normalize(join(UPLOAD_DIR, UPLOAD_PREFIX)))) return;
  if (existsSync(safe)) rmSync(safe, { force: true });
}

async function productExists(productId: number): Promise<boolean> {
  const row = await db.product.findUnique({ where: { product_id: productId }, select: { product_id: true } });
  return row !== null;
}

/** Adds uploaded pictures to the end of a product's gallery. */
export async function addImages(productId: number, files: { mimetype: string; size: number; buffer: Buffer }[]): Promise<void> {
  if (!(await productExists(productId))) throw apiError(404, "not_found", "المنتج مش موجود.");
  if (files.length === 0) throw apiError(400, "invalid_image", "مفيش صورة مرفوعة.");

  const last = await db.productImage.aggregate({
    where: { product_id: productId },
    _max: { sort_order: true },
  });
  let order = (last._max.sort_order ?? -1) + 1;

  const saved = files.map((file) => saveImage(file));
  try {
    for (const image of saved) {
      await db.productImage.create({ data: { product_id: productId, image: image.path, sort_order: order } });
      order += 1;
    }
  } catch (failure) {
    // The rows did not land, so the bytes must not stay behind either.
    for (const image of saved) removeImageFile(image.path);
    throw failure;
  }

  const product = await db.product.findUnique({ where: { product_id: productId }, select: { image: true } });
  if (!product?.image) {
    await db.product.update({ where: { product_id: productId }, data: { image: saved[0].path } });
  }
}

/** Makes one picture the product's main image. */
export async function setPrimaryImage(productId: number, imageId: number): Promise<void> {
  const row = await db.productImage.findFirst({
    where: { product_image_id: imageId, product_id: productId },
    select: { image: true },
  });
  if (!row) throw apiError(404, "not_found", "الصورة مش موجودة على المنتج ده.");
  await db.product.update({ where: { product_id: productId }, data: { image: row.image } });
}

/** Removes one picture: its row, its bytes when they are ours, and the main-image pointer. */
export async function deleteImage(productId: number, imageId: number): Promise<void> {
  const row = await db.productImage.findFirst({
    where: { product_image_id: imageId, product_id: productId },
    select: { image: true },
  });
  if (!row) throw apiError(404, "not_found", "الصورة مش موجودة على المنتج ده.");

  await db.productImage.delete({ where: { product_image_id: imageId } });
  removeImageFile(row.image);

  const product = await db.product.findUnique({ where: { product_id: productId }, select: { image: true } });
  if (product && product.image === row.image) {
    const next = await db.productImage.findFirst({
      where: { product_id: productId },
      orderBy: [{ sort_order: "asc" }, { product_image_id: "asc" }],
      select: { image: true },
    });
    await db.product.update({ where: { product_id: productId }, data: { image: next?.image ?? null } });
  }
}

/** Rewrites the gallery order to the ids the admin sent, in that order. */
export async function reorderImages(productId: number, ids: number[]): Promise<void> {
  const rows = await db.productImage.findMany({
    where: { product_id: productId },
    select: { product_image_id: true },
  });
  const known = new Set(rows.map((row) => row.product_image_id));
  if (ids.length === 0 || ids.some((id) => !known.has(id))) {
    throw apiError(400, "invalid_order", "الترتيب المرسل فيه صورة مش موجودة على المنتج.");
  }
  await db.$transaction(
    ids.map((id, index) =>
      db.productImage.update({ where: { product_image_id: id }, data: { sort_order: index } }),
    ),
  );
}
