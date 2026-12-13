import { db } from "../common/db";
import { defaultLanguageId } from "../common/languages";

/**
 * Product options: the choices a shopper makes before adding to the cart.
 *
 * An option is the question ("المقاس") and its values are the answers ("٤٠",
 * "٤١"). The old store gives each option a type — select, radio, checkbox,
 * input — which decides how the product page asks it, so the type is edited
 * here too and never guessed.
 */

export const OPTION_TYPES = ["select", "radio", "checkbox", "input", "textarea", "file"] as const;
export type OptionType = (typeof OPTION_TYPES)[number];

export type AdminOptionValue = { id: number; name: string; image: string; usedByProducts: number };
export type AdminOption = {
  id: number;
  name: string;
  type: string;
  sortOrder: number;
  required: boolean;
  values: AdminOptionValue[];
};

async function defaultLanguage(): Promise<number> {
  const languageId = await defaultLanguageId();
  if (languageId !== null) return languageId;
  const first = await db.language.findFirst({ select: { language_id: true }, orderBy: { language_id: "asc" } });
  if (!first) throw new Error("no language");
  return first.language_id;
}

export async function listOptions(): Promise<AdminOption[]> {
  const languageId = await defaultLanguage();
  const [options, names, values, valueNames, usage] = await Promise.all([
    db.option.findMany({ orderBy: [{ sort_order: "asc" }, { option_id: "asc" }] }),
    db.optionDescription.findMany({ select: { option_id: true, name: true, language_id: true } }),
    db.optionValue.findMany({ orderBy: [{ sort_order: "asc" }, { option_value_id: "asc" }] }),
    db.optionValueDescription.findMany({ select: { option_value_id: true, name: true, language_id: true } }),
    db.productOption.groupBy({ by: ["option_id"], _count: { product_id: true } }),
  ]);

  const optionName = new Map<number, string>();
  for (const row of names) {
    if (!optionName.has(row.option_id) || row.language_id === languageId) optionName.set(row.option_id, row.name);
  }
  const valueName = new Map<number, string>();
  for (const row of valueNames) {
    if (!valueName.has(row.option_value_id) || row.language_id === languageId) {
      valueName.set(row.option_value_id, row.name);
    }
  }
  const usageByOption = new Map(usage.map((row) => [row.option_id, row._count.product_id]));

  return options.map((option) => ({
    id: option.option_id,
    name: optionName.get(option.option_id) ?? "",
    type: option.type,
    sortOrder: option.sort_order,
    required: (usageByOption.get(option.option_id) ?? 0) > 0,
    values: values
      .filter((value) => value.option_id === option.option_id)
      .map((value) => ({
        id: value.option_value_id,
        name: valueName.get(value.option_value_id) ?? "",
        image: value.image,
        usedByProducts: usageByOption.get(option.option_id) ?? 0,
      })),
  }));
}

export async function createOption(name: string, type: OptionType, sortOrder = 0): Promise<number> {
  const languageId = await defaultLanguage();
  const option = await db.option.create({ data: { type, sort_order: sortOrder }, select: { option_id: true } });
  await db.optionDescription.create({
    data: { option_id: option.option_id, language_id: languageId, name },
  });
  return option.option_id;
}

export async function updateOption(
  id: number,
  input: { name?: string; type?: OptionType; sortOrder?: number },
): Promise<void> {
  const languageId = await defaultLanguage();
  if (input.type !== undefined || input.sortOrder !== undefined) {
    await db.option.update({
      where: { option_id: id },
      data: {
        ...(input.type !== undefined ? { type: input.type } : {}),
        ...(input.sortOrder !== undefined ? { sort_order: input.sortOrder } : {}),
      },
    });
  }
  if (input.name !== undefined) {
    await db.optionDescription.upsert({
      where: { option_id_language_id: { option_id: id, language_id: languageId } },
      create: { option_id: id, language_id: languageId, name: input.name },
      update: { name: input.name },
    });
  }
}

export async function deleteOption(id: number): Promise<void> {
  const used = await db.productOption.count({ where: { option_id: id } });
  if (used > 0) throw new Error("option-in-use");
  await db.$transaction([
    db.optionValueDescription.deleteMany({ where: { option_id: id } }),
    db.productOptionValue.deleteMany({ where: { option_id: id } }),
    db.optionValue.deleteMany({ where: { option_id: id } }),
    db.optionDescription.deleteMany({ where: { option_id: id } }),
    db.option.delete({ where: { option_id: id } }),
  ]);
}

export async function createOptionValue(optionId: number, name: string): Promise<number> {
  const languageId = await defaultLanguage();
  const value = await db.optionValue.create({
    data: { option_id: optionId, image: "", sort_order: 0 },
    select: { option_value_id: true },
  });
  await db.optionValueDescription.create({
    data: {
      option_value_id: value.option_value_id,
      option_id: optionId,
      language_id: languageId,
      name,
    },
  });
  return value.option_value_id;
}

export async function renameOptionValue(id: number, name: string): Promise<void> {
  const languageId = await defaultLanguage();
  const row = await db.optionValue.findUnique({ where: { option_value_id: id }, select: { option_id: true } });
  if (!row) throw new Error("value-missing");
  await db.optionValueDescription.upsert({
    where: { option_value_id_language_id: { option_value_id: id, language_id: languageId } },
    create: { option_value_id: id, option_id: row.option_id, language_id: languageId, name },
    update: { name },
  });
}

export async function deleteOptionValue(id: number): Promise<void> {
  const used = await db.productOptionValue.count({ where: { option_value_id: id } });
  if (used > 0) throw new Error("value-in-use");
  await db.$transaction([
    db.optionValueDescription.deleteMany({ where: { option_value_id: id } }),
    db.optionValue.delete({ where: { option_value_id: id } }),
  ]);
}
