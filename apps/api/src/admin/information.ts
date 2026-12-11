import { db } from "../common/db";
import { apiError } from "../common/errors";

/**
 * The store's information pages, edited from the dashboard.
 *
 * The old store keeps each page as one row per language in
 * oc_information_description, and the storefront reads the row for the language
 * being browsed. Editing writes the same rows, so the page changes with no
 * deploy and the English page keeps its own text.
 */
export type InformationRow = {
  id: number;
  status: boolean;
  sortOrder: number;
  languages: { languageId: number; code: string; title: string; description: string }[];
};

export async function informationRows(): Promise<InformationRow[]> {
  const pages = await db.information.findMany({
    select: { information_id: true, status: true, sort_order: true },
    orderBy: [{ sort_order: "asc" }, { information_id: "asc" }],
  });
  const descriptions = await db.informationDescription.findMany({
    select: { information_id: true, language_id: true, title: true, description: true },
  });
  const languages = await db.language.findMany({ select: { language_id: true, code: true }, orderBy: { sort_order: "asc" } });
  const codeById = new Map(languages.map((row) => [row.language_id, row.code]));

  return pages.map((page) => ({
    id: page.information_id,
    status: page.status,
    sortOrder: page.sort_order,
    languages: descriptions
      .filter((row) => row.information_id === page.information_id)
      .map((row) => ({
        languageId: row.language_id,
        code: codeById.get(row.language_id) ?? String(row.language_id),
        title: row.title,
        description: row.description,
      }))
      .sort((a, b) => a.languageId - b.languageId),
  }));
}

export async function saveInformation(input: {
  id: number;
  status: boolean;
  languages: { languageId: number; title: string; description: string }[];
}): Promise<void> {
  const id = Number(input.id);
  if (!Number.isInteger(id) || id <= 0) throw apiError(400, "invalid_id", "رقم الصفحة غير صحيح.");
  const page = await db.information.findUnique({ where: { information_id: id }, select: { information_id: true } });
  if (!page) throw apiError(404, "not_found", "الصفحة مش موجودة.");

  await db.information.update({ where: { information_id: id }, data: { status: Boolean(input.status) } });

  for (const language of input.languages ?? []) {
    const languageId = Number(language.languageId);
    if (!Number.isInteger(languageId) || languageId <= 0) continue;
    const title = String(language.title ?? "").trim();
    if (title === "" || title.length > 64) throw apiError(400, "invalid_title", "عنوان الصفحة مطلوب (٦٤ حرف كحد أقصى).");
    const description = String(language.description ?? "");
    if (description.length > 200_000) throw apiError(400, "invalid_body", "نص الصفحة طويل جداً.");

    await db.informationDescription.upsert({
      where: { information_id_language_id: { information_id: id, language_id: languageId } },
      create: {
        information_id: id,
        language_id: languageId,
        title,
        description,
        meta_title: "",
        meta_description: "",
        meta_keyword: "",
      },
      update: { title, description },
    });
  }
}
