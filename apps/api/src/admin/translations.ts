import { db } from "../common/db";
import { apiError } from "../common/errors";

/**
 * The store's own translation overrides.
 *
 * A row here replaces one language key on one route, for one store: the value
 * is what the storefront prints instead of the language file's text. The old
 * admin lists the store, the language, the route, the key and the value, and
 * edits the value in place.
 */
export type TranslationRow = {
  id: number;
  storeId: number;
  storeName: string;
  languageId: number;
  languageName: string;
  route: string;
  key: string;
  value: string;
};

export type TranslationInput = {
  storeId: number;
  languageId: number;
  route: string;
  key: string;
  value: string;
};

export async function translationRows(limit = 200): Promise<TranslationRow[]> {
  const [rows, stores, languages] = await Promise.all([
    db.translation.findMany({
      select: {
        translation_id: true,
        store_id: true,
        language_id: true,
        route: true,
        key: true,
        value: true,
      },
      orderBy: { translation_id: "desc" },
      take: Math.min(500, Math.max(20, limit)),
    }),
    db.store.findMany({ select: { store_id: true, name: true } }),
    db.language.findMany({ select: { language_id: true, name: true } }),
  ]);

  const storeName = new Map(stores.map((row) => [row.store_id, row.name]));
  const languageName = new Map(languages.map((row) => [row.language_id, row.name]));

  return rows.map((row) => ({
    id: row.translation_id,
    storeId: row.store_id,
    storeName: storeName.get(row.store_id) ?? "",
    languageId: row.language_id,
    languageName: languageName.get(row.language_id) ?? "",
    route: row.route,
    key: row.key,
    value: row.value,
  }));
}

export async function translationTargets(): Promise<{
  stores: { id: number; name: string }[];
  languages: { id: number; name: string }[];
}> {
  const [stores, languages] = await Promise.all([
    db.store.findMany({ select: { store_id: true, name: true }, orderBy: { store_id: "asc" } }),
    db.language.findMany({ select: { language_id: true, name: true }, orderBy: { sort_order: "asc" } }),
  ]);
  return {
    stores: stores.map((row) => ({ id: row.store_id, name: row.name })),
    languages: languages.map((row) => ({ id: row.language_id, name: row.name })),
  };
}

function clean(input: TranslationInput) {
  const route = String(input.route ?? "").trim();
  const key = String(input.key ?? "").trim();
  if (!Number.isInteger(input.storeId) || input.storeId <= 0) throw apiError(400, "store_required", "المتجر مطلوب.");
  if (!Number.isInteger(input.languageId) || input.languageId <= 0) {
    throw apiError(400, "language_required", "اللغة مطلوبة.");
  }
  if (route === "" || route.length > 64) throw apiError(400, "route_required", "المسار مطلوب (٦٤ حرف كحد أقصى).");
  if (key === "" || key.length > 64) throw apiError(400, "key_required", "مفتاح الكود مطلوب (٦٤ حرف كحد أقصى).");
  return { storeId: input.storeId, languageId: input.languageId, route, key, value: String(input.value ?? "") };
}

export async function createTranslation(input: TranslationInput): Promise<number> {
  const row = await db.translation.create({
    data: {
      store_id: clean(input).storeId,
      language_id: clean(input).languageId,
      route: clean(input).route,
      key: clean(input).key,
      value: clean(input).value,
      date_added: new Date(),
      is_html: false,
    },
    select: { translation_id: true },
  });
  return row.translation_id;
}

export async function updateTranslation(id: number, value: string): Promise<void> {
  const existing = await db.translation.findUnique({ where: { translation_id: id }, select: { translation_id: true } });
  if (!existing) throw apiError(404, "not_found", "الترجمة مش موجودة.");
  await db.translation.update({ where: { translation_id: id }, data: { value: String(value ?? "") } });
}

export async function deleteTranslation(id: number): Promise<void> {
  await db.translation.delete({ where: { translation_id: id } });
}
