import { db } from "../common/db";

/**
 * What one signed-in admin may do, as the old store records it.
 *
 * The group's stored JSON is the pair of route lists the old admin keeps:
 * `access` is the routes the group may open, `modify` the routes it may change.
 * The first group is the store's own administrator group and is never limited,
 * which is the same rule the old admin applies.
 */
export type AdminPermissions = {
  isAdministrator: boolean;
  access: Set<string>;
  modify: Set<string>;
};

export async function adminPermissions(adminId: number): Promise<AdminPermissions | null> {
  const user = await db.user.findUnique({
    where: { user_id: adminId },
    select: { user_group_id: true, status: true },
  });
  if (!user || !user.status) return null;

  const [group, first] = await Promise.all([
    db.userGroup.findUnique({ where: { user_group_id: user.user_group_id }, select: { permission: true } }),
    db.userGroup.findFirst({ orderBy: { user_group_id: "asc" }, select: { user_group_id: true } }),
  ]);

  const isAdministrator = user.user_group_id === (first?.user_group_id ?? 1);
  const list = (value: unknown): string[] =>
    Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === "string") : [];

  let access: string[] = [];
  let modify: string[] = [];
  try {
    const parsed = JSON.parse(group?.permission ?? "{}") as { access?: unknown; modify?: unknown };
    access = list(parsed.access);
    modify = list(parsed.modify);
  } catch {
    // A permission value that cannot be read grants nothing.
  }

  return { isAdministrator, access: new Set(access), modify: new Set(modify) };
}
