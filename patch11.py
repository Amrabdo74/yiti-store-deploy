import io, re, sys

def rw(path, pairs):
    s = io.open(path, encoding='utf-8').read()
    for old, new in pairs:
        if old not in s:
            print("MISS in", path, ":", old[:70].replace("\n","\\n")); sys.exit(1)
        s = s.replace(old, new, 1)
    io.open(path, 'w', encoding='utf-8').write(s)
    print("patched", path)

rw('apps/api/src/admin/admin.controller.ts', [
("""  @Get("attributes")
  async attributes(@Headers("authorization") authorization?: string) {
    await this.admin.state(this.token(authorization));
    const { listAttributeGroups } = await import("../queries/attributes");
    return { groups: await listAttributeGroups() };
  }""",
"""  @Get("attributes")
  async attributes(@Headers("authorization") authorization?: string) {
    await this.admin.state(this.token(authorization));
    const { listAttributeGroups, listAttributes } = await import("../queries/attributes");
    const [rows, groups] = await Promise.all([listAttributes(), listAttributeGroups()]);
    return { rows, groups };
  }"""),
("""    const input = parseWith(z.object({ name: z.string().trim().min(1).max(64) }), body);
    const { createAttribute } = await import("../queries/attributes");
    return { id: await createAttribute(groupId, input.name) };""",
"""    const input = parseWith(
      z.object({
        name: z.string().trim().min(1).max(64),
        sortOrder: z.number().int().min(0).max(9999).optional(),
      }),
      body,
    );
    const { createAttribute } = await import("../queries/attributes");
    return { id: await createAttribute(groupId, input.name, input.sortOrder ?? 0) };"""),
("""    const input = parseWith(z.object({ name: z.string().trim().min(1).max(64) }), body);
    const { renameAttribute } = await import("../queries/attributes");
    await renameAttribute(attributeId, input.name);""",
"""    const input = parseWith(
      z.object({
        name: z.string().trim().min(1).max(64).optional(),
        groupId: z.number().int().positive().optional(),
        sortOrder: z.number().int().min(0).max(9999).optional(),
      }),
      body,
    );
    const { updateAttribute } = await import("../queries/attributes");
    await updateAttribute(attributeId, input);"""),
("""      z.object({ name: z.string().trim().min(1).max(128), type: z.enum(OPTION_TYPES) }),
      body,
    );
    return { id: await createOption(input.name, input.type) };""",
"""      z.object({
        name: z.string().trim().min(1).max(128),
        type: z.enum(OPTION_TYPES),
        sortOrder: z.number().int().min(0).max(9999).optional(),
      }),
      body,
    );
    return { id: await createOption(input.name, input.type, input.sortOrder ?? 0) };"""),
("""        name: z.string().trim().min(1).max(128).optional(),
        type: z.enum(OPTION_TYPES).optional(),
      }),
      body,
    );
    await updateOption(optionId, input);""",
"""        name: z.string().trim().min(1).max(128).optional(),
        type: z.enum(OPTION_TYPES).optional(),
        sortOrder: z.number().int().min(0).max(9999).optional(),
      }),
      body,
    );
    await updateOption(optionId, input);"""),
])

rw('apps/api/src/queries/options.ts', [
("""export type AdminOption = {
  id: number;
  name: string;
  type: string;
  required: boolean;
  values: AdminOptionValue[];
};""",
"""export type AdminOption = {
  id: number;
  name: string;
  type: string;
  sortOrder: number;
  required: boolean;
  values: AdminOptionValue[];
};"""),
("""    type: option.type,
    required:""",
"""    type: option.type,
    sortOrder: option.sort_order,
    required:"""),
("""export async function createOption(name: string, type: OptionType): Promise<number> {
  const languageId = await defaultLanguage();
  const option = await db.option.create({ data: { type, sort_order: 0 }, select: { option_id: true } });""",
"""export async function createOption(name: string, type: OptionType, sortOrder = 0): Promise<number> {
  const languageId = await defaultLanguage();
  const option = await db.option.create({ data: { type, sort_order: sortOrder }, select: { option_id: true } });"""),
("""export async function updateOption(id: number, input: { name?: string; type?: OptionType }): Promise<void> {
  const languageId = await defaultLanguage();
  if (input.type !== undefined) {
    await db.option.update({ where: { option_id: id }, data: { type: input.type } });
  }""",
"""export async function updateOption(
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
  }"""),
])

rw('apps/web/lib/api/admin.ts', [
("""export type AdminOption = { id: number; name: string; type: string; required: boolean; values: AdminOptionValue[] };""",
"""export type AdminOption = {
  id: number;
  name: string;
  type: string;
  sortOrder: number;
  required: boolean;
  values: AdminOptionValue[];
};"""),
("""export async function adminCreateOption(body: { name: string; type: string }) {""",
"""export async function adminCreateOption(body: { name: string; type: string; sortOrder?: number }) {"""),
("""export async function adminUpdateOption(id: number, body: { name?: string; type?: string }) {""",
"""export async function adminUpdateOption(id: number, body: { name?: string; type?: string; sortOrder?: number }) {"""),
("""export type AdminAttributeRow = { id: number; name: string; productCount: number };
export type AdminAttributeGroup = {
  id: number;
  name: string;
  sortOrder: number;
  attributes: AdminAttributeRow[];
};

export async function adminAttributes() {
  return apiFetch<{ groups: AdminAttributeGroup[] }>("/api/admin/attributes", { token: await adminToken() });
}""",
"""export type AdminAttributeRow = {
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

export async function adminAttributes() {
  return apiFetch<{ rows: AdminAttributeRow[]; groups: AdminAttributeGroup[] }>("/api/admin/attributes", {
    token: await adminToken(),
  });
}"""),
("""export async function adminCreateAttribute(groupId: number, name: string) {
  return apiFetch<{ id: number }>(`/api/admin/attributes/${groupId}/values`, {
    method: "POST",
    token: await adminToken(),
    body: { name },
  });
}""",
"""export async function adminCreateAttribute(groupId: number, name: string, sortOrder?: number) {
  return apiFetch<{ id: number }>(`/api/admin/attributes/${groupId}/values`, {
    method: "POST",
    token: await adminToken(),
    body: { name, sortOrder },
  });
}"""),
("""export async function adminRenameAttribute(id: number, name: string) {
  return apiFetch<{ ok: boolean }>(`/api/admin/attribute-values/${id}`, {
    method: "POST",
    token: await adminToken(),
    body: { name },
  });
}""",
"""export async function adminUpdateAttribute(
  id: number,
  body: { name?: string; groupId?: number; sortOrder?: number },
) {
  return apiFetch<{ ok: boolean }>(`/api/admin/attribute-values/${id}`, {
    method: "POST",
    token: await adminToken(),
    body,
  });
}"""),
])

rw('apps/web/app/admin/user-groups/page.tsx', [
("""            <tr>
              <th className={th}>اسم المجموعة</th>
              <th className={th}>المستخدمون</th>
              <th className={th}>مسارات مسموحة</th>
              <th className={th}>مسارات قابلة للتعديل</th>
              <th className={th}>تحرير</th>
            </tr>""",
"""            <tr>
              <th className={th}>اسم مجموعات المدراء</th>
              <th className={th}>تحرير</th>
            </tr>"""),
("""                <td className={`${td} text-ink`} data-label="اسم المجموعة">{group.name}</td>
                <td className={`${td} text-xs text-ink-soft`} data-label="المستخدمون">{group.users}</td>
                <td className={`${td} text-xs text-ink-soft`} dir="ltr" data-label="مسارات مسموحة">{group.access.length}</td>
                <td className={`${td} text-xs text-ink-soft`} dir="ltr" data-label="مسارات قابلة للتعديل">{group.modify.length}</td>""",
"""                <td className={`${td} text-ink`} data-label="اسم مجموعات المدراء">{group.name}</td>"""),
("""                <td className="px-3 py-6 text-center text-sm text-muted" colSpan={5}>مفيش مجموعات لسه.</td>""",
"""                <td className="px-3 py-6 text-center text-sm text-muted" colSpan={2}>مفيش مجموعات لسه.</td>"""),
])
