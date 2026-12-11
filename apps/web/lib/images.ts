/**
 * Image paths in the old database are relative to the store's image folder
 * (for example "catalog/demo/product.jpg"). Until the media pipeline is
 * decided, the base URL is configuration, not code.
 */
const IMAGE_BASE_URL = (process.env.NEXT_PUBLIC_IMAGE_BASE_URL ?? "").replace(/\/+$/, "");

/**
 * Pictures uploaded from the dashboard live on the API host under /uploads,
 * while the old catalogue's paths are relative to the old store's image folder.
 * The two are told apart by the path itself, so nothing has to be duplicated in
 * the database.
 */
const UPLOAD_BASE_URL = (
  process.env.NEXT_PUBLIC_UPLOAD_BASE_URL ??
  process.env.NEXT_PUBLIC_API_URL ??
  ""
).replace(/\/+$/, "");

export function productImageUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  if (/^(https?:)?\/\//i.test(path) || /^data:/i.test(path)) return path;
  const clean = path.replace(/^\/+/, "");
  // Everything the store shows comes from our own server: an uploaded picture
  // is already there, and a catalogue picture is pulled there on first request.
  if (UPLOAD_BASE_URL) return `${UPLOAD_BASE_URL}/uploads/${clean}`;
  if (clean.startsWith("uploads/")) return `/${clean}`;
  return IMAGE_BASE_URL ? `${IMAGE_BASE_URL}/${clean}` : `/${clean}`;
}
