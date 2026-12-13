import { randomBytes } from "node:crypto";
import { db } from "../common/db";
import { apiError } from "../common/errors";

/**
 * The API users the store lets in.
 *
 * A user is a name and a key in oc_api, plus the addresses allowed to use it in
 * oc_api_ip. The key is shown once, when it is created: the column holds it in
 * the clear, the way the old store keeps it, and this page reads it back only to
 * fill the form that made it.
 */
export type AdminApiUser = {
  id: number;
  username: string;
  key: string;
  status: boolean;
  dateAdded: string;
  ips: { id: number; ip: string }[];
  sessions: number;
};

export async function listApiUsers(): Promise<{ rows: AdminApiUser[] }> {
  const [users, ips, sessions] = await Promise.all([
    db.api.findMany({ orderBy: { api_id: "asc" } }),
    db.apiIp.findMany({ orderBy: { api_ip_id: "asc" } }),
    db.apiSession.groupBy({ by: ["api_id"], _count: { _all: true } }),
  ]);
  const sessionCount = new Map(sessions.map((row) => [row.api_id, row._count._all]));

  return {
    rows: users.map((user) => ({
      id: user.api_id,
      username: user.username,
      key: user.key,
      status: user.status,
      dateAdded: user.date_added.toISOString(),
      dateModified: user.date_modified.toISOString(),
      ips: ips.filter((row) => row.api_id === user.api_id).map((row) => ({ id: row.api_ip_id, ip: row.ip })),
      sessions: sessionCount.get(user.api_id) ?? 0,
    })),
  };
}

export async function createApiUser(username: string, ip: string): Promise<{ id: number; key: string }> {
  const name = username.trim();
  if (name === "") throw apiError(400, "username_required", "اسم المستخدم مطلوب.");
  if (name.length > 64) throw apiError(400, "username_too_long", "اسم المستخدم أطول من ٦٤ حرف.");
  const taken = await db.api.findFirst({ where: { username: name }, select: { api_id: true } });
  if (taken) throw apiError(409, "username_taken", "الاسم ده مستخدم بالفعل.");

  const key = randomBytes(20).toString("hex");
  const now = new Date();
  const created = await db.api.create({
    data: { username: name, key, status: true, date_added: now, date_modified: now },
    select: { api_id: true },
  });
  const address = ip.trim();
  if (address !== "") {
    await db.apiIp.create({ data: { api_id: created.api_id, ip: address.slice(0, 40) } });
  }
  return { id: created.api_id, key };
}

export async function setApiUserStatus(id: number, status: boolean): Promise<void> {
  const existing = await db.api.findUnique({ where: { api_id: id }, select: { api_id: true } });
  if (!existing) throw apiError(404, "not_found", "المستخدم مش موجود.");
  await db.api.update({ where: { api_id: id }, data: { status, date_modified: new Date() } });
}

export async function regenerateApiKey(id: number): Promise<{ key: string }> {
  const existing = await db.api.findUnique({ where: { api_id: id }, select: { api_id: true } });
  if (!existing) throw apiError(404, "not_found", "المستخدم مش موجود.");
  const key = randomBytes(20).toString("hex");
  await db.api.update({ where: { api_id: id }, data: { key, date_modified: new Date() } });
  return { key };
}

export async function addApiIp(id: number, ip: string): Promise<number> {
  const existing = await db.api.findUnique({ where: { api_id: id }, select: { api_id: true } });
  if (!existing) throw apiError(404, "not_found", "المستخدم مش موجود.");
  const address = ip.trim();
  if (address === "") throw apiError(400, "ip_required", "العنوان مطلوب.");
  if (address.length > 40) throw apiError(400, "ip_too_long", "العنوان أطول من ٤٠ حرف.");
  const created = await db.apiIp.create({ data: { api_id: id, ip: address }, select: { api_ip_id: true } });
  return created.api_ip_id;
}

export async function deleteApiIp(ipId: number): Promise<void> {
  const existing = await db.apiIp.findUnique({ where: { api_ip_id: ipId }, select: { api_ip_id: true } });
  if (!existing) throw apiError(404, "not_found", "العنوان مش موجود.");
  await db.apiIp.delete({ where: { api_ip_id: ipId } });
}

export async function deleteApiUser(id: number): Promise<void> {
  const existing = await db.api.findUnique({ where: { api_id: id }, select: { api_id: true } });
  if (!existing) throw apiError(404, "not_found", "المستخدم مش موجود.");
  await db.apiIp.deleteMany({ where: { api_id: id } });
  await db.apiSession.deleteMany({ where: { api_id: id } });
  await db.api.delete({ where: { api_id: id } });
}
