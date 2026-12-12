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
/**
 * Uploaded pictures (paths under uploads/) are served by this app's own
 * /uploads route. The old catalogue keeps loading from the store's image folder,
 * which serves them to any referrer; that is the address the catalogue's rows
 * already point at, so nothing is copied or rewritten.
 */
const SERVE_LOCALLY = (process.env.NEXT_PUBLIC_IMAGE_MODE ?? "legacy") === "local";

const UPLOAD_BASE_URL = (
  process.env.NEXT_PUBLIC_UPLOAD_BASE_URL ??
  process.env.NEXT_PUBLIC_API_URL ??
  ""
).replace(/\/+$/, "");

export function productImageUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  if (/^(https?:)?\/\//i.test(path) || /^data:/i.test(path)) return path;
  // The old store's paths carry spaces and brackets ("accessories Icon (1).jpg"),
  // so each segment is encoded before it becomes part of a URL.
  const clean = path
    .replace(/^\/+/, "")
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
  // A picture uploaded from the dashboard lives on our own server.
  if (clean.startsWith("uploads/")) {
    return SERVE_LOCALLY && UPLOAD_BASE_URL ? `${UPLOAD_BASE_URL}/${clean}` : `/${clean}`;
  }
  // A catalogue picture keeps the address its row already has.
  if (SERVE_LOCALLY) return `/uploads/${clean}`;
  return IMAGE_BASE_URL ? `${IMAGE_BASE_URL}/${clean}` : `/${clean}`;
}
