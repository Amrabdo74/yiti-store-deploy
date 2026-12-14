import { existsSync, mkdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, extname, join } from "node:path";
import { randomUUID } from "node:crypto";
import { db } from "../common/db";
import { apiError } from "../common/errors";
import { UPLOAD_DIR } from "./product-images";

/**
 * The downloadable files the store hands out, edited from the dashboard.
 *
 * The old store keeps a download as a row in oc_download (the stored file name
 * and the mask the customer sees) with one name per language in
 * oc_download_description, and links it to products through
 * oc_product_to_download. The same rows are written here.
 *
 * The bytes live in their own folder, next to the picture folder but not inside
 * it, because everything under the picture folder is served as a plain URL. A
 * download is only ever handed out by the API after it has checked who is
 * asking, so a file in this folder has no address a browser can guess.
 */
export const DOWNLOAD_DIR = (process.env.DOWNLOAD_DIR ?? join(dirname(UPLOAD_DIR), "downloads")).replace(/\/+$/, "");

/** A download is a document or an archive, not a picture: bigger, but still bounded. */
const ALLOWED = new Map<string, string>([
  ["application/pdf", ".pdf"],
  ["application/zip", ".zip"],
  ["application/x-zip-compressed", ".zip"],
  ["application/x-rar-compressed", ".rar"],
  ["application/vnd.rar", ".rar"],
  ["application/x-7z-compressed", ".7z"],
  ["application/msword", ".doc"],
  ["application/vnd.openxmlformats-officedocument.wordprocessingml.document", ".docx"],
  ["application/vnd.ms-excel", ".xls"],
  ["application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", ".xlsx"],
  ["text/csv", ".csv"],
  ["text/plain", ".txt"],
  ["application/octet-stream", ""],
]);

export const MAX_DOWNLOAD_BYTES = 20 * 1024 * 1024;

export type DownloadRow = {
  id: number;
  name: string;
  nameEn: string;
  filename: string;
  mask: string;
  dateAdded: string;
  /** The seller's store that owns the file, as the old admin shows it; empty for the store's own files. */
  vendorStore: string;
  /** Whether the file itself is on this server; rows carried over from the old store may not be. */
  available: boolean;
  sizeBytes: number;
};

function storedFile(filename: string): string | null {
  const clean = filename.replace(/^\/+/, "");
  if (clean === "" || clean.includes("..") || clean.includes("/")) return null;
  return join(DOWNLOAD_DIR, clean);
}

function ensureDir(): void {
  if (!existsSync(DOWNLOAD_DIR)) mkdirSync(DOWNLOAD_DIR, { recursive: true });
}

/** The language a name is written in: Arabic first, English second, whatever the store's order is. */
async function languageIds(): Promise<{ ar: number; en: number }> {
  const languages = await db.language.findMany({ select: { language_id: true, code: true }, orderBy: { sort_order: "asc" } });
  const ar = languages.find((row) => row.code === "ar")?.language_id ?? languages[0]?.language_id ?? 1;
  const en = languages.find((row) => row.code === "en")?.language_id ?? languages[1]?.language_id ?? ar;
  return { ar, en };
}

export async function downloadRows(): Promise<{ rows: DownloadRow[]; total: number }> {
  const [downloads, descriptions, languages, vendorLinks] = await Promise.all([
    db.download.findMany({ orderBy: { download_id: "asc" } }),
    db.downloadDescription.findMany(),
    languageIds(),
    db.purpletreeVendorDownloads.findMany({ select: { download_id: true, seller_id: true } }),
  ]);

  // A seller is a customer; the store's own name lives in the vendor description.
  const sellerIds = [...new Set(vendorLinks.map((link) => link.seller_id))];
  const storeNames = sellerIds.length
    ? await db.kaVendorDescription.findMany({
        where: { customer_id: { in: sellerIds } },
        select: { customer_id: true, name: true, language_id: true },
      })
    : [];
  const storeName = new Map<number, string>();
  for (const row of storeNames) {
    if (!storeName.has(row.customer_id) || row.language_id === languages.ar) storeName.set(row.customer_id, row.name);
  }
  const storeByDownload = new Map<number, string>();
  for (const link of vendorLinks) {
    const name = storeName.get(link.seller_id);
    if (name && !storeByDownload.has(link.download_id)) storeByDownload.set(link.download_id, name);
  }

  const rows = downloads.map((download) => {
    const name = descriptions.find((row) => row.download_id === download.download_id && row.language_id === languages.ar)?.name;
    const nameEn = descriptions.find((row) => row.download_id === download.download_id && row.language_id === languages.en)?.name;
    const file = storedFile(download.filename);
    const present = file !== null && existsSync(file);
    return {
      id: download.download_id,
      name: name ?? nameEn ?? "",
      nameEn: nameEn ?? "",
      filename: download.filename,
      mask: download.mask,
      dateAdded: download.date_added.toISOString(),
      vendorStore: storeByDownload.get(download.download_id) ?? "",
      available: present,
      sizeBytes: present && file ? statSync(file).size : 0,
    };
  });

  return { rows, total: rows.length };
}

function cleanName(value: string, label: string): string {
  const name = value.trim();
  if (name === "") throw apiError(400, "name_required", `${label} مطلوب.`);
  if (name.length < 3) throw apiError(400, "name_too_short", `${label} أقصر من ٣ حروف.`);
  if (name.length > 64) throw apiError(400, "name_too_long", `${label} أطول من ٦٤ حرف.`);
  return name;
}

function cleanMask(value: string): string {
  const mask = value.trim();
  if (mask === "") throw apiError(400, "mask_required", "اسم الملف اللي بيشوفه العميل مطلوب.");
  if (mask.length < 3) throw apiError(400, "mask_too_short", "اسم الملف اللي بيشوفه العميل أقصر من ٣ حروف.");
  if (mask.length > 128) throw apiError(400, "mask_too_long", "اسم الملف اللي بيشوفه العميل أطول من ١٢٨ حرف.");
  return mask;
}

/** Saves one uploaded file and returns the name stored in oc_download.filename. */
function saveFile(file: { originalname?: string; mimetype: string; size: number; buffer: Buffer }): string {
  if (file.size <= 0) throw apiError(400, "empty_file", "الملف فاضي.");
  if (file.size > MAX_DOWNLOAD_BYTES) throw apiError(400, "file_too_large", "حجم الملف أكبر من ٢٠ ميجا.");
  const fromName = extname(file.originalname ?? "").toLowerCase();
  const ext = ALLOWED.get(file.mimetype) || fromName;
  if (ext === "" || ext === undefined) throw apiError(400, "invalid_file", "نوع الملف مش مدعوم.");
  if (ext.length > 8 || !/^\.[a-z0-9]+$/.test(ext)) throw apiError(400, "invalid_file", "نوع الملف مش مدعوم.");
  ensureDir();
  const stored = `${randomUUID()}${ext}`;
  writeFileSync(join(DOWNLOAD_DIR, stored), file.buffer, { mode: 0o600 });
  return stored;
}

export async function createDownload(input: {
  file?: { originalname?: string; mimetype: string; size: number; buffer: Buffer };
  nameAr: string;
  nameEn: string;
  mask: string;
}): Promise<number> {
  if (!input.file) throw apiError(400, "file_required", "اختار الملف اللي هيتحمّل.");
  const nameAr = cleanName(input.nameAr, "الاسم بالعربي");
  const nameEn = cleanName(input.nameEn, "الاسم بالإنجليزي");
  const mask = cleanMask(input.mask);
  const filename = saveFile(input.file);

  const created = await db.download.create({
    data: {
      filename,
      mask,
      date_added: new Date(),
    },
    select: { download_id: true },
  });

  const languages = await languageIds();
  const names: { languageId: number; name: string }[] = [
    { languageId: languages.ar, name: nameAr },
    { languageId: languages.en, name: nameEn },
  ];
  for (const entry of names) {
    await db.downloadDescription.create({
      data: { download_id: created.download_id, language_id: entry.languageId, name: entry.name },
    });
  }

  return created.download_id;
}

export async function updateDownload(input: {
  id: number;
  file?: { originalname?: string; mimetype: string; size: number; buffer: Buffer };
  nameAr: string;
  nameEn: string;
  mask: string;
}): Promise<void> {
  const id = Number(input.id);
  if (!Number.isInteger(id) || id <= 0) throw apiError(400, "invalid_id", "رقم الملف غير صحيح.");
  const existing = await db.download.findUnique({ where: { download_id: id }, select: { download_id: true, filename: true } });
  if (!existing) throw apiError(404, "not_found", "الملف مش موجود.");

  const nameAr = cleanName(input.nameAr, "الاسم بالعربي");
  const nameEn = cleanName(input.nameEn, "الاسم بالإنجليزي");
  const mask = cleanMask(input.mask);

  let filename = existing.filename;
  // The old form checks is_file(DIR_DOWNLOAD . filename) on both add and edit, so an edit that keeps the
  // stored name refuses a row whose file is not on disk. A carried-over row keeps pointing at nothing, and
  // the old screen would not save it either; uploading a file is the way past it.
  if (!input.file) {
    const kept = storedFile(existing.filename);
    if (!kept || !existsSync(kept)) throw apiError(400, "file_missing", "الملف مش موجود في مجلد التنزيلات. ارفع الملف تاني.");
  }
  if (input.file) {
    filename = saveFile(input.file);
    const previous = storedFile(existing.filename);
    // Only a file this folder holds is removed; a row carried over from the old
    // store keeps pointing at nothing, and there is nothing here to delete.
    if (previous && existsSync(previous)) rmSync(previous, { force: true });
  }

  await db.download.update({ where: { download_id: id }, data: { filename, mask } });

  const languages = await languageIds();
  for (const entry of [
    { languageId: languages.ar, name: nameAr },
    { languageId: languages.en, name: nameEn },
  ]) {
    await db.downloadDescription.upsert({
      where: { download_id_language_id: { download_id: id, language_id: entry.languageId } },
      create: { download_id: id, language_id: entry.languageId, name: entry.name },
      update: { name: entry.name },
    });
  }
}

export async function deleteDownload(id: number): Promise<void> {
  const existing = await db.download.findUnique({ where: { download_id: id }, select: { download_id: true, filename: true } });
  if (!existing) throw apiError(404, "not_found", "الملف مش موجود.");

  // A product still offering this file would lose what it hands the customer.
  const linked = await db.productToDownload.count({ where: { download_id: id } });
  if (linked > 0) throw apiError(409, "download_in_use", "الملف مرتبط بمنتج، شيله من المنتج الأول.");

  await db.downloadDescription.deleteMany({ where: { download_id: id } });
  await db.download.delete({ where: { download_id: id } });

  const file = storedFile(existing.filename);
  if (file && existsSync(file)) rmSync(file, { force: true });
}

/** The bytes of one download, for the route that hands them out after a check. */
export async function downloadFile(id: number): Promise<{ path: string; name: string; mask: string }> {
  const row = await db.download.findUnique({
    where: { download_id: id },
    select: { download_id: true, filename: true, mask: true, downloadDescriptions: { select: { name: true, language_id: true } } },
  });
  if (!row) throw apiError(404, "not_found", "الملف مش موجود.");
  const file = storedFile(row.filename);
  if (!file || !existsSync(file)) throw apiError(404, "file_missing", "ملف التحميل مش على السيرفر.");
  const name = row.downloadDescriptions[0]?.name ?? row.filename;
  return { path: file, name, mask: row.mask };
}
