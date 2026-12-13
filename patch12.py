import io, sys

def rw(path, pairs):
    s = io.open(path, encoding='utf-8').read()
    for old, new in pairs:
        if old not in s:
            print("MISS in", path, ":", old[:80].replace("\n","\\n")); sys.exit(1)
        s = s.replace(old, new, 1)
    io.open(path,'w',encoding='utf-8').write(s)
    print("patched", path)

rw('apps/api/src/queries/filters.ts', [
("""export type AdminFilterRow = { id: number; name: string; productCount: number };
export type AdminFilterGroup = { id: number; name: string; sortOrder: number; filters: AdminFilterRow[] };""",
"""export type AdminFilterRow = {
  id: number;
  name: string;
  groupId: number;
  groupName: string;
  sortOrder: number;
};
export type AdminFilterGroup = { id: number; name: string; sortOrder: number; filterCount: number };"""),
("""export async function listFilterGroups(): Promise<AdminFilterGroup[]> {
  const languageId = (await defaultLanguageId()) ?? 0;
  const [groups, groupNames, filters, counts] = await Promise.all([
    db.filterGroup.findMany({ orderBy: [{ sort_order: "asc" }, { filter_group_id: "asc" }] }),
    db.filterGroupDescription.findMany({ select: { filter_group_id: true, name: true, language_id: true } }),
    db.filter.findMany({ orderBy: [{ sort_order: "asc" }, { filter_id: "asc" }] }),
    db.productFilter.groupBy({ by: ["filter_id"], _count: { product_id: true } }),
  ]);

  const groupName = new Map<number, string>();
  for (const row of groupNames) {
    if (!groupName.has(row.filter_group_id) || row.language_id === languageId) {
      groupName.set(row.filter_group_id, row.name);
    }
  }

  const names = await namesFor(filters.map((filter) => filter.filter_id));
  const countByFilter = new Map(counts.map((row) => [row.filter_id, row._count.product_id]));

  return groups.map((group) => ({
    id: group.filter_group_id,
    name: groupName.get(group.filter_group_id) ?? "",
    sortOrder: group.sort_order,
    filters: filters
      .filter((filter) => filter.filter_group_id === group.filter_group_id)
      .map((filter) => ({
        id: filter.filter_id,
        name: names.get(filter.filter_id) ?? "",
        productCount: countByFilter.get(filter.filter_id) ?? 0,
      })),
  }));
}""",
"""export async function listFilterGroups(): Promise<AdminFilterGroup[]> {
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
}"""),
("""export async function createFilter(groupId: number, name: string): Promise<number> {
  const languageId = await languageFor("filter");
  const filter = await db.filter.create({
    data: { filter_group_id: groupId, sort_order: 0 },
    select: { filter_id: true },
  });""",
"""export async function createFilter(groupId: number, name: string, sortOrder = 0): Promise<number> {
  const languageId = await languageFor("filter");
  const filter = await db.filter.create({
    data: { filter_group_id: groupId, sort_order: sortOrder },
    select: { filter_id: true },
  });"""),
("""export async function renameFilter(id: number, name: string): Promise<void> {
  const languageId = await languageFor("filter");
  const row = await db.filter.findUnique({ where: { filter_id: id }, select: { filter_group_id: true } });
  if (!row) throw new Error("filter-missing");
  await db.filterDescription.upsert({
    where: { filter_id_language_id: { filter_id: id, language_id: languageId } },
    create: { filter_id: id, filter_group_id: row.filter_group_id, language_id: languageId, name },
    update: { name },
  });
}""",
"""export async function updateFilter(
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
}"""),
])

rw('apps/api/src/admin/admin.controller.ts', [
("""  @Get("filters")
  async filters(@Headers("authorization") authorization?: string) {
    await this.admin.state(this.token(authorization));
    const { listFilterGroups } = await import("../queries/filters");
    return { groups: await listFilterGroups() };
  }""",
"""  @Get("filters")
  async filters(@Headers("authorization") authorization?: string) {
    await this.admin.state(this.token(authorization));
    const { listFilterGroups, listFilters } = await import("../queries/filters");
    const [rows, groups] = await Promise.all([listFilters(), listFilterGroups()]);
    return { rows, groups };
  }"""),
("""    const input = parseWith(z.object({ name: z.string().trim().min(1).max(64) }), body);
    const { createFilter } = await import("../queries/filters");
    return { id: await createFilter(groupId, input.name) };""",
"""    const input = parseWith(
      z.object({
        name: z.string().trim().min(1).max(64),
        sortOrder: z.number().int().min(0).max(9999).optional(),
      }),
      body,
    );
    const { createFilter } = await import("../queries/filters");
    return { id: await createFilter(groupId, input.name, input.sortOrder ?? 0) };"""),
("""    const input = parseWith(z.object({ name: z.string().trim().min(1).max(64) }), body);
    const { renameFilter } = await import("../queries/filters");
    await renameFilter(filterId, input.name);""",
"""    const input = parseWith(
      z.object({
        name: z.string().trim().min(1).max(64).optional(),
        groupId: z.number().int().positive().optional(),
        sortOrder: z.number().int().min(0).max(9999).optional(),
      }),
      body,
    );
    const { updateFilter } = await import("../queries/filters");
    await updateFilter(filterId, input);"""),
])

rw('apps/web/lib/api/admin.ts', [
("""export type AdminFilterRow = { id: number; name: string; productCount: number };
export type AdminFilterGroup = { id: number; name: string; sortOrder: number; filters: AdminFilterRow[] };

export async function adminFilters() {
  return apiFetch<{ groups: AdminFilterGroup[] }>("/api/admin/filters", { token: await adminToken() });
}""",
"""export type AdminFilterRow = {
  id: number;
  name: string;
  groupId: number;
  groupName: string;
  sortOrder: number;
};
export type AdminFilterGroup = { id: number; name: string; sortOrder: number; filterCount: number };

export async function adminFilters() {
  return apiFetch<{ rows: AdminFilterRow[]; groups: AdminFilterGroup[] }>("/api/admin/filters", {
    token: await adminToken(),
  });
}"""),
("""export async function adminCreateFilter(groupId: number, name: string) {
  return apiFetch<{ id: number }>(`/api/admin/filters/${groupId}/values`, {
    method: "POST",
    token: await adminToken(),
    body: { name },
  });
}""",
"""export async function adminCreateFilter(groupId: number, name: string, sortOrder?: number) {
  return apiFetch<{ id: number }>(`/api/admin/filters/${groupId}/values`, {
    method: "POST",
    token: await adminToken(),
    body: { name, sortOrder },
  });
}"""),
("""export async function adminRenameFilter(id: number, name: string) {
  return apiFetch<{ ok: boolean }>(`/api/admin/filter-values/${id}`, {
    method: "POST",
    token: await adminToken(),
    body: { name },
  });
}""",
"""export async function adminUpdateFilter(id: number, body: { name?: string; groupId?: number; sortOrder?: number }) {
  return apiFetch<{ ok: boolean }>(`/api/admin/filter-values/${id}`, {
    method: "POST",
    token: await adminToken(),
    body,
  });
}"""),
])
