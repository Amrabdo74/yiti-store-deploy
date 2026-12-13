import { db } from "../common/db";
import { defaultLanguageId } from "../common/languages";

/**
 * Product attributes, as the old admin lists them.
 *
 * The old store shows one flat table: the description name (اسم الوصف), the
 * kind of description it belongs to (نوع الوصف, its attribute group) and the
 * sort order. Groups are still the bucket an attribute lives in, so they are
 * read and edited here as well, but the list itself is the attributes.
 */

export type AdminAttributeRow = {
  id: number;
  name: string;
  groupId: number;
  groupName: string;
  sortOrder: number;
};

export type AdminAttributeGroup = {
  id: number;
  name: string;
  sortOrder: number;
  attributeCount: number;
};

async function defaultLanguage(): Promise<number> {
  const languageId = await defaultLanguageId();
  if (languageId !== null) return languageId;
  const first = await db.language.findFirst({ select: { language_id: true }, orderBy: { language_id: "asc" } });
  if (!first) throw new Error("no language");
  return first.language_id;
}

/** One name per id, preferring the store's default language. */
function pickName(rows: { id: number; name: string; language_id: number }[], languageId: number) {
  const names = new Map<number, string>();
  for (const row of rows) {
    if (!names.has(row.id) || row.language_id === languageId) names.set(row.id, row.name);
  }
  return names;
}

export async function listAttributeGroups(): Promise<AdminAttributeGroup[]> {
  const languageId = await defaultLanguage();
  const [groups, groupNames, counts] = await Promise.all([
    db.attributeGroup.findMany({
      select: { attribute_group_id: true, sort_order: true },
      orderBy: [{ sort_order: "asc" }, { attribute_group_id: "asc" }],
    }),
    db.attributeGroupDescription.findMany({
      select: { attribute_group_id: true, name: true, language_id: true },
    }),
    db.attribute.groupBy({ by: ["attribute_group_id"], _count: { attribute_id: true } }),
  ]);

  const nameById = pickName(
    groupNames.map((row) => ({ id: row.attribute_group_id, name: row.name, language_id: row.language_id })),
    languageId,
  );
  const countById = new Map(counts.map((row) => [row.attribute_group_id, row._count.attribute_id]));

  return groups.map((group) => ({
    id: group.attribute_group_id,
    name: nameById.get(group.attribute_group_id) ?? "",
    sortOrder: group.sort_order,
    attributeCount: countById.get(group.attribute_group_id) ?? 0,
  }));
}

export async function listAttributes(): Promise<AdminAttributeRow[]> {
  const languageId = await defaultLanguage();
  const [attributes, descriptions, groupNames] = await Promise.all([
    db.attribute.findMany({
      select: { attribute_id: true, attribute_group_id: true, sort_order: true },
      orderBy: [{ sort_order: "asc" }, { attribute_id: "asc" }],
    }),
    db.attributeDescription.findMany({ select: { attribute_id: true, name: true, language_id: true } }),
    db.attributeGroupDescription.findMany({
      select: { attribute_group_id: true, name: true, language_id: true },
    }),
  ]);

  const nameById = pickName(
    descriptions.map((row) => ({ id: row.attribute_id, name: row.name, language_id: row.language_id })),
    languageId,
  );
  const groupNameById = pickName(
    groupNames.map((row) => ({ id: row.attribute_group_id, name: row.name, language_id: row.language_id })),
    languageId,
  );

  return attributes.map((attribute) => ({
    id: attribute.attribute_id,
    name: nameById.get(attribute.attribute_id) ?? "",
    groupId: attribute.attribute_group_id,
    groupName: groupNameById.get(attribute.attribute_group_id) ?? "",
    sortOrder: attribute.sort_order,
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

export async function createAttribute(groupId: number, name: string, sortOrder = 0): Promise<number> {
  const languageId = await defaultLanguage();
  const attribute = await db.attribute.create({
    data: { attribute_group_id: groupId, sort_order: sortOrder },
    select: { attribute_id: true },
  });
  await db.attributeDescription.create({
    data: { attribute_id: attribute.attribute_id, language_id: languageId, name },
  });
  return attribute.attribute_id;
}

export async function updateAttribute(
  id: number,
  input: { name?: string; groupId?: number; sortOrder?: number },
): Promise<void> {
  const languageId = await defaultLanguage();
  if (input.groupId !== undefined || input.sortOrder !== undefined) {
    await db.attribute.update({
      where: { attribute_id: id },
      data: {
        ...(input.groupId !== undefined ? { attribute_group_id: input.groupId } : {}),
        ...(input.sortOrder !== undefined ? { sort_order: input.sortOrder } : {}),
      },
    });
  }
  if (input.name !== undefined) {
    await db.attributeDescription.upsert({
      where: { attribute_id_language_id: { attribute_id: id, language_id: languageId } },
      create: { attribute_id: id, language_id: languageId, name: input.name },
      update: { name: input.name },
    });
  }
}

export async function deleteAttribute(id: number): Promise<void> {
  const used = await db.productAttribute.count({ where: { attribute_id: id } });
  if (used > 0) throw new Error("attribute-in-use");
  await db.$transaction([
    db.attributeDescription.deleteMany({ where: { attribute_id: id } }),
    db.attribute.delete({ where: { attribute_id: id } }),
  ]);
}
