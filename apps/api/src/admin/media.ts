import { existsSync } from "node:fs";
import { join, normalize, sep } from "node:path";
import { UPLOAD_DIR } from "./product-images";

/**
 * Where a stored picture path points on this server.
 *
 * The dashboard's uploads are the only files this API serves; the catalogue's
 * own pictures keep loading from the address their rows already carry, so
 * nothing is copied out of the old store. A path that tries to climb out of the
 * upload folder resolves to nothing.
 */
export function localFile(path: string): string | null {
  const clean = path.replace(/^\/+/, "");
  if (clean === "" || clean.includes("..")) return null;
  const root = normalize(UPLOAD_DIR);
  const target = normalize(join(root, clean));
  if (!target.startsWith(root + sep)) return null;
  return target;
}

/** True when a path is already a file on this server. */
export function hasLocal(path: string): boolean {
  const file = localFile(path);
  return file !== null && existsSync(file);
}
