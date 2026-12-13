import { db } from "../common/db";
import { getLanguages } from "./languages";

/**
 * The extra customer fields the checkout and the account pages ask for.
 *
 * The old admin's list is اسم الخيار · الموقع · النوع · ترتيب الفرز, and its editor
 * carries the name per language, where the field shows (account, address,
 * affiliate), its type, the choices for a list field, the validation rule, and
 * whether each customer group must fill it.
 */

export type AdminCustomField = {
  id: number;
  name: string;
  location: string;
  type: string;
  validation: string;
  sortOrder: number;
  status: boolean;
  values: string[];
  requiredFor: { customerGroupId: number; required: boolean }[];
  usedBy: number;
};

export type CustomFieldInput = {
  name: string;
  location: string;
  type: string;
  validation: string;
  sortOrder: number;
  status: boolean;
  values: string[];
  requiredFor: { customerGroupId: number; required: boolean }[];
};

const MULTI_TYPES = new Set(["select", "radio", "checkbox"]);

export async function listCustomFields(): Promise<AdminCustomField[]> {
  const [fields, descriptions, valueRows, valueNames, groups] = await Promise.all([
    db.customField.findMany({
      orderBy: { sort_order: "asc" },
      select: { custom_field_id: true, type: true, location: true, validation: true, sort_order: true, status: true },
    }),
    db.customFieldDescription.findMany({ select: { custom_field_id: true, language_id: true, name: true } }),
    db.customFieldValue.findMany({ select: { custom_field_id: true, custom_field_value_id: true, sort_order: true } }),
    db.customFieldValueDescription.findMany({ select: { custom_field_value_id: true, language_id: true, name: true } }),
    db.customFieldCustomerGroup.findMany({ select: { custom_field_id: true, customer_group_id: true, required: true } }),
  ]);

  const nameById = new Map<number, { languageId: number; name: string }[]>();
  for (const row of descriptions) {
    const list = nameById.get(row.custom_field_id) ?? [];
    list.push({ languageId: row.language_id, name: row.name });
    nameById.set(row.custom_field_id, list);
  }

  const valueNameById = new Map<number, { languageId: number; name: string }[]>();
  for (const row of valueNames) {
    const list = valueNameById.get(row.custom_field_value_id) ?? [];
    list.push({ languageId: row.language_id, name: row.name });
    valueNameById.set(row.custom_field_value_id, list);
  }

  const valuesByField = new Map<number, { sortOrder: number; name: string }[]>();
  for (const row of valueRows) {
    const list = valuesByField.get(row.custom_field_id) ?? [];
    const names = (valueNameById.get(row.custom_field_value_id) ?? []).sort((a, b) => a.languageId - b.languageId);
    list.push({ sortOrder: row.sort_order, name: names[0]?.name ?? "" });
    valuesByField.set(row.custom_field_id, list);
  }

  const requiredByField = new Map<number, { customerGroupId: number; required: boolean }[]>();
  for (const row of groups) {
    const list = requiredByField.get(row.custom_field_id) ?? [];
    list.push({ customerGroupId: row.customer_group_id, required: row.required });
    requiredByField.set(row.custom_field_id, list);
  }

  return fields.map((field) => ({
    id: field.custom_field_id,
    name: (nameById.get(field.custom_field_id) ?? []).sort((a, b) => a.languageId - b.languageId)[0]?.name ?? "",
    location: field.location,
    type: field.type,
    validation: field.validation,
    sortOrder: field.sort_order,
    status: field.status,
    values: (valuesByField.get(field.custom_field_id) ?? []).sort((a, b) => a.sortOrder - b.sortOrder).map((v) => v.name),
    requiredFor: requiredByField.get(field.custom_field_id) ?? [],
    usedBy: 0,
  }));
}

/** Choices and per-group requirements are written as a whole, exactly as the old form does. */
async function writeChildren(fieldId: number, input: CustomFieldInput, languages: { id: number }[]): Promise<void> {
  await db.customFieldValueDescription.deleteMany({ where: { custom_field_id: fieldId } });
  await db.customFieldValue.deleteMany({ where: { custom_field_id: fieldId } });
  if (MULTI_TYPES.has(input.type)) {
    let sort = 1;
    for (const value of input.values) {
      const created = await db.customFieldValue.create({
        data: { custom_field_id: fieldId, sort_order: sort },
        select: { custom_field_value_id: true },
      });
      for (const language of languages) {
        await db.customFieldValueDescription.create({
          data: { custom_field_value_id: created.custom_field_value_id, language_id: language.id, custom_field_id: fieldId, name: value },
        });
      }
      sort += 1;
    }
  }

  await db.customFieldCustomerGroup.deleteMany({ where: { custom_field_id: fieldId } });
  for (const entry of input.requiredFor) {
    await db.customFieldCustomerGroup.create({
      data: { custom_field_id: fieldId, customer_group_id: entry.customerGroupId, required: entry.required },
    });
  }
}

export async function createCustomField(input: CustomFieldInput): Promise<number> {
  const languages = await getLanguages();
  if (languages.length === 0) throw new Error("no language");
  const created = await db.customField.create({
    data: {
      type: input.type,
      value: "",
      validation: input.validation,
      location: input.location,
      status: input.status,
      sort_order: input.sortOrder,
    },
    select: { custom_field_id: true },
  });
  for (const language of languages) {
    await db.customFieldDescription.create({
      data: { custom_field_id: created.custom_field_id, language_id: language.id, name: input.name },
    });
  }
  await writeChildren(created.custom_field_id, input, languages);
  return created.custom_field_id;
}

export async function updateCustomField(id: number, input: CustomFieldInput): Promise<void> {
  const languages = await getLanguages();
  await db.customField.update({
    where: { custom_field_id: id },
    data: {
      type: input.type,
      validation: input.validation,
      location: input.location,
      status: input.status,
      sort_order: input.sortOrder,
    },
  });
  await db.customFieldDescription.updateMany({ where: { custom_field_id: id }, data: { name: input.name } });
  await writeChildren(id, input, languages);
}

export async function deleteCustomField(id: number): Promise<void> {
  await db.customFieldValueDescription.deleteMany({ where: { custom_field_id: id } });
  await db.customFieldValue.deleteMany({ where: { custom_field_id: id } });
  await db.customFieldCustomerGroup.deleteMany({ where: { custom_field_id: id } });
  await db.customFieldDescription.deleteMany({ where: { custom_field_id: id } });
  await db.customField.delete({ where: { custom_field_id: id } });
}
