import { db } from "../common/db";
import { getLanguages } from "../queries/languages";

/**
 * Stock statuses, and the units lengths and weights are measured in.
 *
 * A product carries a stock status ("متوفر", "تحت الطلب") and a unit for its
 * dimensions. The status is named per language under one id, the way the old
 * store keeps it, so a status added here is named in every language at once.
 */

export type AdminStockStatus = {
  id: number;
  name: string;
  names: { languageCode: string; name: string }[];
  productCount: number;
};

export type AdminUnitRow = { id: number; title: string; unit: string; value: number; productCount: number };

export async function listStockStatuses(): Promise<AdminStockStatus[]> {
  const [rows, counts, languages] = await Promise.all([
    db.stockStatus.findMany({ orderBy: [{ stock_status_id: "asc" }, { language_id: "asc" }] }),
    db.product.groupBy({ by: ["stock_status_id"], _count: { product_id: true } }),
    getLanguages(),
  ]);
  const countById = new Map(counts.map((row) => [row.stock_status_id, row._count.product_id]));
  const codeById = new Map(languages.map((language) => [language.id, language.code]));

  const byId = new Map<number, AdminStockStatus>();
  for (const row of rows) {
    const entry = byId.get(row.stock_status_id) ?? {
      id: row.stock_status_id,
      name: "",
      names: [],
      productCount: countById.get(row.stock_status_id) ?? 0,
    };
    entry.names.push({ languageCode: codeById.get(row.language_id) ?? "", name: row.name });
    if (entry.name === "") entry.name = row.name;
    byId.set(row.stock_status_id, entry);
  }
  return Array.from(byId.values());
}

export async function createStockStatus(name: string): Promise<number> {
  const languages = await getLanguages();
  if (languages.length === 0) throw new Error("no language");
  const created = await db.stockStatus.create({
    data: { language_id: languages[0].id, name },
    select: { stock_status_id: true },
  });
  for (const language of languages.slice(1)) {
    await db.stockStatus.create({
      data: { stock_status_id: created.stock_status_id, language_id: language.id, name },
    });
  }
  return created.stock_status_id;
}

export async function renameStockStatus(id: number, name: string): Promise<void> {
  await db.stockStatus.updateMany({ where: { stock_status_id: id }, data: { name } });
}

export async function deleteStockStatus(id: number): Promise<void> {
  const used = await db.product.count({ where: { stock_status_id: id } });
  if (used > 0) throw new Error("status-in-use");
  await db.stockStatus.deleteMany({ where: { stock_status_id: id } });
}

export async function listLengthClasses(): Promise<AdminUnitRow[]> {
  const [rows, names, counts] = await Promise.all([
    db.lengthClass.findMany({ orderBy: { length_class_id: "asc" } }),
    db.lengthClassDescription.findMany({ select: { length_class_id: true, title: true, unit: true, language_id: true } }),
    db.product.groupBy({ by: ["length_class_id"], _count: { product_id: true } }),
  ]);
  const label = new Map<number, { title: string; unit: string }>();
  for (const row of names) {
    if (!label.has(row.length_class_id)) label.set(row.length_class_id, { title: row.title, unit: row.unit });
  }
  const countById = new Map(counts.map((row) => [row.length_class_id, row._count.product_id]));
  return rows.map((row) => ({
    id: row.length_class_id,
    title: label.get(row.length_class_id)?.title ?? "",
    unit: label.get(row.length_class_id)?.unit ?? "",
    value: Number(row.value),
    productCount: countById.get(row.length_class_id) ?? 0,
  }));
}

export async function listWeightClasses(): Promise<AdminUnitRow[]> {
  const [rows, names, counts] = await Promise.all([
    db.weightClass.findMany({ orderBy: { weight_class_id: "asc" } }),
    db.weightClassDescription.findMany({ select: { weight_class_id: true, title: true, unit: true, language_id: true } }),
    db.product.groupBy({ by: ["weight_class_id"], _count: { product_id: true } }),
  ]);
  const label = new Map<number, { title: string; unit: string }>();
  for (const row of names) {
    if (!label.has(row.weight_class_id)) label.set(row.weight_class_id, { title: row.title, unit: row.unit });
  }
  const countById = new Map(counts.map((row) => [row.weight_class_id, row._count.product_id]));
  return rows.map((row) => ({
    id: row.weight_class_id,
    title: label.get(row.weight_class_id)?.title ?? "",
    unit: label.get(row.weight_class_id)?.unit ?? "",
    value: Number(row.value),
    productCount: countById.get(row.weight_class_id) ?? 0,
  }));
}

/** Adds a length unit; the value is how many of the store's base units it holds. */
export async function createLengthClass(input: { title: string; unit: string; value: number }): Promise<number> {
  const languages = await getLanguages();
  const row = await db.lengthClass.create({ data: { value: input.value }, select: { length_class_id: true } });
  for (const language of languages) {
    await db.lengthClassDescription.create({
      data: {
        length_class_id: row.length_class_id,
        language_id: language.id,
        title: input.title,
        unit: input.unit,
      },
    });
  }
  return row.length_class_id;
}

export async function createWeightClass(input: { title: string; unit: string; value: number }): Promise<number> {
  const languages = await getLanguages();
  const row = await db.weightClass.create({ data: { value: input.value }, select: { weight_class_id: true } });
  for (const language of languages) {
    await db.weightClassDescription.create({
      data: {
        weight_class_id: row.weight_class_id,
        language_id: language.id,
        title: input.title,
        unit: input.unit,
      },
    });
  }
  return row.weight_class_id;
}

export async function updateUnitClass(
  kind: "length" | "weight",
  id: number,
  input: { title?: string; unit?: string; value?: number },
): Promise<void> {
  if (kind === "length") {
    if (input.value !== undefined) {
      await db.lengthClass.update({ where: { length_class_id: id }, data: { value: input.value } });
    }
    if (input.title !== undefined || input.unit !== undefined) {
      const rows = await db.lengthClassDescription.findMany({ where: { length_class_id: id } });
      for (const row of rows) {
        await db.lengthClassDescription.update({
          where: { length_class_id_language_id: { length_class_id: id, language_id: row.language_id } },
          data: {
            ...(input.title !== undefined ? { title: input.title } : {}),
            ...(input.unit !== undefined ? { unit: input.unit } : {}),
          },
        });
      }
    }
    return;
  }
  if (input.value !== undefined) {
    await db.weightClass.update({ where: { weight_class_id: id }, data: { value: input.value } });
  }
  if (input.title !== undefined || input.unit !== undefined) {
    const rows = await db.weightClassDescription.findMany({ where: { weight_class_id: id } });
    for (const row of rows) {
      await db.weightClassDescription.update({
        where: { weight_class_id_language_id: { weight_class_id: id, language_id: row.language_id } },
        data: {
          ...(input.title !== undefined ? { title: input.title } : {}),
          ...(input.unit !== undefined ? { unit: input.unit } : {}),
        },
      });
    }
  }
}

export async function deleteUnitClass(kind: "length" | "weight", id: number): Promise<void> {
  if (kind === "length") {
    const used = await db.product.count({ where: { length_class_id: id } });
    if (used > 0) throw new Error("unit-in-use");
    await db.lengthClassDescription.deleteMany({ where: { length_class_id: id } });
    await db.lengthClass.delete({ where: { length_class_id: id } });
    return;
  }
  const used = await db.product.count({ where: { weight_class_id: id } });
  if (used > 0) throw new Error("unit-in-use");
  await db.weightClassDescription.deleteMany({ where: { weight_class_id: id } });
  await db.weightClass.delete({ where: { weight_class_id: id } });
}
