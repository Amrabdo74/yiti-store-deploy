import { hasLocal } from "../admin/media";
import { readSetting } from "../queries/store-settings";

/**
 * The picture the old 404 module put beside the message: `module_page404_image`, a path under the
 * old store's /image/. It is returned only when this server actually holds that file — on the old
 * store the setting points at `catalog/404/page_not_found.png`, which is not there, and the old
 * page renders a broken image for it. A setting with no file behind it draws nothing here.
 */
export async function page404Image(): Promise<{ image: string }> {
  const path = await readSetting("module_page404_image");
  if (path === "" || !hasLocal(path)) return { image: "" };
  return { image: `/uploads/${path.replace(/^\/+/, "")}` };
}
