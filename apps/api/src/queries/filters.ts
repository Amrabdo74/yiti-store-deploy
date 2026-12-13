import { db } from "../common/db";
import { defaultLanguageId } from "../common/languages";

/**
 * Product filters, as the old store groups them.
 *
 * A filter group ("اللون") holds filters ("أحمر"), and a product carries the
 * filters it matches. The names live per language, so every read resolves the
 * store's default language and falls back to any name rather than showing a
 * blank row.
 */

export type AdminFilterRow = {
  id: number;
  name: string;
  groupId: number;
  groupName: string;
  sortOrder: number;
};
export type AdminFilterGroup = { id: number; name: string; sortOrder: number; filterCount: number };

async function namesFor(ids: number[]): Promise<Map<number, string>> {
  if (ids.length === 0) return new Map();
  const languageId = (await defaultLanguageId()) ?? 0;
  const rows = await db.filterDescription.findMany({
    where: { filter_id: { in: ids } },
    select: { filter_id: true, name: true, language_id: true },
  });
  const names = new Map<number, string>();
  for (const row of rows) {
    if (!names.has(row.filter_id) || row.language_id === languageId) names.set(row.filter_id, row.name);
  }
  return names;
}

export async function listFilterGroups(): Promise<AdminFilterGroup[]> {
  const languageId = (await defaultLanguageId()) ?? 0;
  const [groups, groupNames, counts] = await Promise.all([
    db.filterGroup.findMany({
      select: { filter_group_id: true, sort_order: true },
      orderBy: [{ sort_order: "asc" }, { filter_group_id: "asc" }],
    }),
    db.filterGroupDescription.findMany({ select: { filter_group_id: true, name: true, language_id: true } }),
    db.filter.groupBy({ by: ["filter_group_id"], _count: { filter_id: true } }),
  ]);

  const groupName = new Map<number, string>();
  for (const row of groupNames) {
    if (!groupName.has(row.filter_group_id) || row.language_id === languageId) {
      groupName.set(row.filter_group_id, row.name);
    }
  }
  const countByGroup = new Map(counts.map((row) => [row.filter_group_id, row._count.filter_id]));

  return groups.map((group) => ({
    id: group.filter_group_id,
    name: groupName.get(group.filter_group_id) ?? "",
    sortOrder: group.sort_order,
    filterCount: countByGroup.get(group.filter_group_id) ?? 0,
  }));
}

export async function listFilters(): Promise<AdminFilterRow[]> {
  const languageId = (await defaultLanguageId()) ?? 0;
  const [filters, groupNames] = await Promise.all([
    db.filter.findMany({
      select: { filter_id: true, filter_group_id: true, sort_order: true },
      orderBy: [{ sort_order: "asc" }, { filter_id: "asc" }],
    }),
    db.filterGroupDescription.findMany({ select: { filter_group_id: true, name: true, language_id: true } }),
  ]);

  const names = await namesFor(filters.map((filter) => filter.filter_id));
  const groupName = new Map<number, string>();
  for (const row of groupNames) {
    if (!groupName.has(row.filter_group_id) || row.language_id === languageId) {
      groupName.set(row.filter_group_id, row.name);
    }
  }

  return filters.map((filter) => ({
    id: filter.filter_id,
    name: names.get(filter.filter_id) ?? "",
    groupId: filter.filter_group_id,
    groupName: groupName.get(filter.filter_group_id) ?? "",
    sortOrder: filter.sort_order,
  }));
}

async function languageFor(name: string): Promise<number> {
  const languageId = await defaultLanguageId();
  if (languageId !== null) return languageId;
  const first = await db.language.findFirst({ select: { language_id: true }, orderBy: { language_id: "asc" } });
  if (!first) throw new Error(`no language for ${name}`);
  return first.language_id;
}

export async function createFilterGroup(name: string): Promise<number> {
  const languageId = await languageFor("filter group");
  const group = await db.filterGroup.create({ data: { sort_order: 0 }, select: { filter_group_id: true } });
  await db.filterGroupDescription.create({
    data: { filter_group_id: group.filter_group_id, language_id: languageId, name },
  });
  return group.filter_group_id;
}

export async function renameFilterGroup(id: number, name: string): Promise<void> {
  const languageId = await languageFor("filter group");
  await db.filterGroupDescription.upsert({
    where: { filter_group_id_language_id: { filter_group_id: id, language_id: languageId } },
    create: { filter_group_id: id, language_id: languageId, name },
    update: { name },
  });
}

export async function deleteFilterGroup(id: number): Promise<void> {
  const used = await db.productFilter.count({ where: { filter: { filter_group_id: id } } });
  if (used > 0) throw new Error("group-in-use");
  await db.$transaction([
    db.filterDescription.deleteMany({ where: { filter_group_id: id } }),
    db.filterGroupDescription.deleteMany({ where: { filter_group_id: id } }),
    db.filter.deleteMany({ where: { filter_group_id: id } }),
    db.filterGroup.delete({ where: { filter_group_id: id } }),
  ]);
}

export async function createFilter(groupId: number, name: string, sortOrder = 0): Promise<number> {
  const languageId = await languageFor("filter");
  const filter = await db.filter.create({
    data: { filter_group_id: groupId, sort_order: sortOrder },
    select: { filter_id: true },
  });
  await db.filterDescription.create({
    data: { filter_id: filter.filter_id, filter_group_id: groupId, language_id: languageId, name },
  });
  return filter.filter_id;
}

export async function updateFilter(
  id: number,
  input: { name?: string; groupId?: number; sortOrder?: number },
): Promise<void> {
  const languageId = await languageFor("filter");
  const row = await db.filter.findUnique({ where: { filter_id: id }, select: { filter_group_id: true } });
  if (!row) throw new Error("filter-missing");
  if (input.groupId !== undefined || input.sortOrder !== undefined) {
    await db.filter.update({
      where: { filter_id: id },
      data: {
        ...(input.groupId !== undefined ? { filter_group_id: input.groupId } : {}),
        ...(input.sortOrder !== undefined ? { sort_order: input.sortOrder } : {}),
      },
    });
  }
  if (input.name !== undefined) {
    await db.filterDescription.upsert({
      where: { filter_id_language_id: { filter_id: id, language_id: languageId } },
      create: {
        filter_id: id,
        filter_group_id: input.groupId ?? row.filter_group_id,
        language_id: languageId,
        name: input.name,
      },
      update: { name: input.name },
    });
  }
}

export async function deleteFilter(id: number): Promise<void> {
  const used = await db.productFilter.count({ where: { filter_id: id } });
  if (used > 0) throw new Error("filter-in-use");
  await db.$transaction([
    db.filterDescription.deleteMany({ where: { filter_id: id } }),
    db.filter.delete({ where: { filter_id: id } }),
  ]);
}
