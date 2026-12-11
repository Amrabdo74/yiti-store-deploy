import { db } from "../common/db";
import { decodeEntitiesOnce } from "../common/html";

export type InformationPage = {
  id: number;
  title: string;
  description: string;
  metaTitle: string | null;
  metaDescription: string | null;
};

/**
 * One of the store's information pages in the language asked for. The old
 * store keeps its Arabic and English text in the same table, so reading the row
 * for the current language is all the page needs.
 */
export async function getInformationPage(
  id: number,
  params: { languageId: number },
): Promise<InformationPage | null> {
  const [page, text] = await Promise.all([
    db.information.findFirst({ where: { information_id: id, status: true }, select: { information_id: true } }),
    db.informationDescription.findFirst({
      where: { information_id: id, language_id: params.languageId },
      select: { title: true, description: true, meta_title: true, meta_description: true },
    }),
  ]);

  if (!page || !text) return null;

  return {
    id: page.information_id,
    title: decodeEntitiesOnce(text.title).trim(),
    description: text.description,
    metaTitle: text.meta_title ? decodeEntitiesOnce(text.meta_title).trim() : null,
    metaDescription: text.meta_description ? decodeEntitiesOnce(text.meta_description).trim() : null,
  };
}
