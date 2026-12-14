import { readSetting } from "../queries/store-settings";

/**
 * What the old 404 module put beside the message: `module_page404_image`, a path under /image/.
 * Empty means the old page showed no picture either.
 */
export async function page404Image(): Promise<{ image: string }> {
  return { image: await readSetting("module_page404_image") };
}
