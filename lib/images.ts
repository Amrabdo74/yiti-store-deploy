/**
 * Image paths in the old database are relative to the store's image folder
 * (for example "catalog/demo/product.jpg"). Until the media pipeline is
 * decided, the base URL is configuration, not code.
 */
const IMAGE_BASE_URL = (process.env.NEXT_PUBLIC_IMAGE_BASE_URL ?? "").replace(/\/+$/, "");

export function productImageUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  if (/^(https?:)?\/\//i.test(path) || /^data:/i.test(path)) return path;
  return IMAGE_BASE_URL ? `${IMAGE_BASE_URL}/${path.replace(/^\/+/, "")}` : `/${path.replace(/^\/+/, "")}`;
}
