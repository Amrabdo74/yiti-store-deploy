import { db } from "../common/db";

/**
 * The languages the store runs in.
 *
 * The old admin's list is اسم اللغة · الرمز · ترتيب الفرز, and its editor writes
 * the locale, the flag image and the directory the translation files live in.
 * A language that any content is written in is not removed.
 */

export type AdminLanguage = {
  id: number;
  name: string;
  code: string;
  locale: string;
  image: string;
  directory: string;
  sortOrder: number;
  status: boolean;
  isStore: boolean;
  productCount: number;
};

export type LanguageInput = {
  name: string;
  code: string;
  locale: string;
  image: string;
  directory: string;
  sortOrder: number;
  status: boolean;
};

export async function listAdminLanguages(): Promise<AdminLanguage[]> {
  const [rows, descriptions, settings] = await Promise.all([
    db.language.findMany({ orderBy: [{ sort_order: "asc" }, { language_id: "asc" }] }),
    db.productDescription.groupBy({ by: ["language_id"], _count: { product_id: true } }),
    db.setting.findMany({ where: { key: { in: ["config_language"] } }, select: { value: true } }),
  ]);
  const countById = new Map(descriptions.map((row) => [row.language_id, row._count.product_id]));
  const storeLanguage = settings[0]?.value ?? "";
  return rows.map((row) => ({
    id: row.language_id,
    name: row.name,
    code: row.code,
    locale: row.locale,
    image: row.image,
    directory: row.directory,
    sortOrder: row.sort_order,
    status: row.status,
    isStore: row.code === storeLanguage,
    productCount: countById.get(row.language_id) ?? 0,
  }));
}

export async function createLanguage(input: LanguageInput): Promise<number> {
  const created = await db.language.create({
    data: {
      name: input.name,
      code: input.code,
      locale: input.locale,
      image: input.image,
      directory: input.directory,
      sort_order: input.sortOrder,
      status: input.status,
    },
    select: { language_id: true },
  });
  return created.language_id;
}

export async function updateLanguage(id: number, input: LanguageInput): Promise<void> {
  await db.language.update({
    where: { language_id: id },
    data: {
      name: input.name,
      code: input.code,
      locale: input.locale,
      image: input.image,
      directory: input.directory,
      sort_order: input.sortOrder,
      status: input.status,
    },
  });
}

export async function deleteLanguage(id: number): Promise<void> {
  const [products, categories, customers] = await Promise.all([
    db.productDescription.count({ where: { language_id: id } }),
    db.categoryDescription.count({ where: { language_id: id } }),
    db.customer.count({ where: { language_id: id } }),
  ]);
  if (products > 0 || categories > 0 || customers > 0) throw new Error("language-in-use");
  await db.language.delete({ where: { language_id: id } });
}
