import { db } from "../common/db";
import type { Language } from "@yiti/shared";

/**
 * Languages configured in the store. Call this once per request and pass the
 * resolved language id to the other queries; never hard-code language ids,
 * because they depend on how the store was installed.
 */
export async function getLanguages(): Promise<Language[]> {
  const rows = await db.language.findMany({
    where: { status: true },
    select: { language_id: true, code: true, name: true },
    orderBy: [{ sort_order: "asc" }, { language_id: "asc" }],
  });

  return rows.map((row, index) => ({
    id: row.language_id,
    code: row.code,
    name: row.name,
    isDefault: index === 0,
  }));
}

/** The store's default language, used when a page has no language context yet. */
export async function getDefaultLanguage(): Promise<Language | null> {
  const languages = await getLanguages();
  return languages.find((language) => language.isDefault) ?? languages[0] ?? null;
}
