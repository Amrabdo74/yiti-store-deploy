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

/**
 * How much of the catalogue is actually translated.
 *
 * The English site is only as good as these numbers, so they are read from the
 * data rather than assumed: per language, how many products have a non-empty
 * name and a non-empty description, and how many categories have a name.
 */
export type LanguageCoverage = {
  id: number;
  code: string;
  name: string;
  isDefault: boolean;
  productsTotal: number;
  productsWithName: number;
  productsWithDescription: number;
  categoriesTotal: number;
  categoriesWithName: number;
};

export async function languageCoverage(): Promise<LanguageCoverage[]> {
  const languages = await getLanguages();
  const [productsTotal, categoriesTotal] = await Promise.all([
    db.product.count({ where: { status: true } }),
    db.category.count({ where: { status: true } }),
  ]);

  return Promise.all(
    languages.map(async (language) => {
      const [productsWithName, productsWithDescription, categoriesWithName] = await Promise.all([
        db.product.count({
          where: {
            status: true,
            productDescriptions: {
              some: { language_id: language.id, name: { not: "" } },
            },
          },
        }),
        db.product.count({
          where: {
            status: true,
            productDescriptions: {
              some: { language_id: language.id, description: { not: "" } },
            },
          },
        }),
        db.category.count({
          where: {
            status: true,
            categoryDescriptions: {
              some: { language_id: language.id, name: { not: "" } },
            },
          },
        }),
      ]);

      return {
        ...language,
        productsTotal,
        productsWithName,
        productsWithDescription,
        categoriesTotal,
        categoriesWithName,
      };
    }),
  );
}
