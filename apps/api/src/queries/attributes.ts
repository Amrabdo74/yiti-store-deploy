import { db } from "../common/db";
import { defaultLanguageId } from "../common/languages";

/**
 * Product attributes, as the old store groups them.
 *
 * An attribute group ("المواصفات") holds attributes ("المادة"), and a product
 * carries the attributes that describe it with a value per language. The
 * dashboard edits the definitions; the values on a product are written from the
 * product form.
 */

export type AdminAttributeRow = { id: number; name: string; productCount: number };
export type AdminAttributeGroup = {
  id: number;
  name: string;
  sortOrder: number;
  attributes: AdminAttributeRow[];
};

async function defaultLanguage(): Promise<number> {
  const languageId = await defaultLanguageId();
  if (languageId !== null) return languageId;
  const first = await db.language.findFirst({ select: { language_id: true }, orderBy: { language_id: "asc" } });
  if (!first) throw new Error("no language");
  return first.language_id;
}

export async function listAttributeGroups(): Promise<AdminAttributeGroup[]> {
  const languageId = await defaultLanguage();
  const [groups, groupNames, attributes, counts] = await Promise.all([
    db.attributeGroup.findMany({ orderBy: [{ sort_order: "asc" }, { attribute_group_id: "asc" }] }),
    db.attributeGroupDescription.findMany({
      select: { attribute_group_id: true, name: true, language_id: true },
    }),
    db.attribute.findMany({ orderBy: [{ sort_order: "asc" }, { attribute_id: "asc" }] }),
    db.productAttribute.groupBy({ by: ["attribute_id"], _count: { product_id: true } }),
  ]);

  const groupName = new Map<number, string>();
  for (const row of groupNames) {
    if (!groupName.has(row.attribute_group_id) || row.language_id === languageId) {
      groupName.set(row.attribute_group_id, row.name);
    }
  }

  const descriptions = await db.attributeDescription.findMany({
    select: { attribute_id: true, name: true, language_id: true },
  });
  const attributeName = new Map<number, string>();
  for (const row of descriptions) {
    if (!attributeName.has(row.attribute_id) || row.language_id === languageId) {
      attributeName.set(row.attribute_id, row.name);
    }
  }
  const countByAttribute = new Map(counts.map((row) => [row.attribute_id, row._count.product_id]));

  return groups.map((group) => ({
    id: group.attribute_group_id,
    name: groupName.get(group.attribute_group_id) ?? "",
    sortOrder: group.sort_order,
    attributes: attributes
      .filter((attribute) => attribute.attribute_group_id === group.attribute_group_id)
      .map((attribute) => ({
        id: attribute.attribute_id,
        name: attributeName.get(attribute.attribute_id) ?? "",
        productCount: countByAttribute.get(attribute.attribute_id) ?? 0,
      })),
  }));
}

export async function createAttributeGroup(name: string): Promise<number> {
  const languageId = await defaultLanguage();
  const group = await db.attributeGroup.create({ data: { sort_order: 0 }, select: { attribute_group_id: true } });
  await db.attributeGroupDescription.create({
    data: { attribute_group_id: group.attribute_group_id, language_id: languageId, name },
  });
  return group.attribute_group_id;
}

export async function renameAttributeGroup(id: number, name: string): Promise<void> {
  const languageId = await defaultLanguage();
  await db.attributeGroupDescription.upsert({
    where: { attribute_group_id_language_id: { attribute_group_id: id, language_id: languageId } },
    create: { attribute_group_id: id, language_id: languageId, name },
    update: { name },
  });
}

export async function deleteAttributeGroup(id: number): Promise<void> {
  const used = await db.productAttribute.count({ where: { attribute: { attribute_group_id: id } } });
  if (used > 0) throw new Error("group-in-use");
  await db.$transaction([
    db.attributeDescription.deleteMany({ where: { attribute: { attribute_group_id: id } } }),
    db.attributeGroupDescription.deleteMany({ where: { attribute_group_id: id } }),
    db.attribute.deleteMany({ where: { attribute_group_id: id } }),
    db.attributeGroup.delete({ where: { attribute_group_id: id } }),
  ]);
}

export async function createAttribute(groupId: number, name: string): Promise<number> {
  const languageId = await defaultLanguage();
  const attribute = await db.attribute.create({
    data: { attribute_group_id: groupId, sort_order: 0 },
    select: { attribute_id: true },
  });
  await db.attributeDescription.create({
    data: { attribute_id: attribute.attribute_id, language_id: languageId, name },
  });
  return attribute.attribute_id;
}

export async function renameAttribute(id: number, name: string): Promise<void> {
  const languageId = await defaultLanguage();
  await db.attributeDescription.upsert({
    where: { attribute_id_language_id: { attribute_id: id, language_id: languageId } },
    create: { attribute_id: id, language_id: languageId, name },
    update: { name },
  });
}

export async function deleteAttribute(id: number): Promise<void> {
  const used = await db.productAttribute.count({ where: { attribute_id: id } });
  if (used > 0) throw new Error("attribute-in-use");
  await db.$transaction([
    db.attributeDescription.deleteMany({ where: { attribute_id: id } }),
    db.attribute.delete({ where: { attribute_id: id } }),
  ]);
}
