import { db } from "../common/db";
import { defaultLanguageId } from "../common/languages";

/**
 * Customer groups, and the points each customer has earned.
 *
 * A group is what the old store used for approvals and for the price and reward
 * differences between kinds of customers, so the rows are the store's own
 * `oc_customer_group` rows rather than a parallel table.
 */

export type AdminCustomerGroup = {
  id: number;
  name: string;
  description: string;
  approval: boolean;
  sortOrder: number;
  customerCount: number;
};

async function defaultLanguage(): Promise<number> {
  const languageId = await defaultLanguageId();
  if (languageId !== null) return languageId;
  const first = await db.language.findFirst({ select: { language_id: true }, orderBy: { language_id: "asc" } });
  if (!first) throw new Error("no language");
  return first.language_id;
}

export async function listCustomerGroups(): Promise<AdminCustomerGroup[]> {
  const languageId = await defaultLanguage();
  const [groups, names, counts] = await Promise.all([
    db.customerGroup.findMany({ orderBy: [{ sort_order: "asc" }, { customer_group_id: "asc" }] }),
    db.customerGroupDescription.findMany({
      select: { customer_group_id: true, name: true, description: true, language_id: true },
    }),
    db.customer.groupBy({ by: ["customer_group_id"], _count: { customer_id: true } }),
  ]);

  const label = new Map<number, { name: string; description: string }>();
  for (const row of names) {
    if (!label.has(row.customer_group_id) || row.language_id === languageId) {
      label.set(row.customer_group_id, { name: row.name, description: row.description });
    }
  }
  const countByGroup = new Map(counts.map((row) => [row.customer_group_id, row._count.customer_id]));

  return groups.map((group) => ({
    id: group.customer_group_id,
    name: label.get(group.customer_group_id)?.name ?? "",
    description: label.get(group.customer_group_id)?.description ?? "",
    approval: group.approval === 1,
    sortOrder: group.sort_order,
    customerCount: countByGroup.get(group.customer_group_id) ?? 0,
  }));
}

export async function createCustomerGroup(input: { name: string; description: string }): Promise<number> {
  const languageId = await defaultLanguage();
  const group = await db.customerGroup.create({ data: { approval: 0, sort_order: 0 }, select: { customer_group_id: true } });
  await db.customerGroupDescription.create({
    data: {
      customer_group_id: group.customer_group_id,
      language_id: languageId,
      name: input.name,
      description: input.description,
    },
  });
  return group.customer_group_id;
}

export async function updateCustomerGroup(
  id: number,
  input: { name?: string; description?: string; approval?: boolean },
): Promise<void> {
  const languageId = await defaultLanguage();
  if (input.approval !== undefined) {
    await db.customerGroup.update({
      where: { customer_group_id: id },
      data: { approval: input.approval ? 1 : 0 },
    });
  }
  if (input.name !== undefined || input.description !== undefined) {
    const existing = await db.customerGroupDescription.findUnique({
      where: { customer_group_id_language_id: { customer_group_id: id, language_id: languageId } },
      select: { name: true, description: true },
    });
    await db.customerGroupDescription.upsert({
      where: { customer_group_id_language_id: { customer_group_id: id, language_id: languageId } },
      create: {
        customer_group_id: id,
        language_id: languageId,
        name: input.name ?? existing?.name ?? "",
        description: input.description ?? existing?.description ?? "",
      },
      update: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
      },
    });
  }
}

/** Removes a group no customer belongs to; a used group would orphan them. */
export async function deleteCustomerGroup(id: number): Promise<void> {
  const used = await db.customer.count({ where: { customer_group_id: id } });
  if (used > 0) throw new Error("group-in-use");
  const groups = await db.customerGroup.count();
  if (groups <= 1) throw new Error("last-group");
  await db.$transaction([
    db.customerGroupDescription.deleteMany({ where: { customer_group_id: id } }),
    db.customerGroup.delete({ where: { customer_group_id: id } }),
  ]);
}

export type AdminRewardRow = {
  customerId: number;
  name: string;
  email: string;
  points: number;
  lastAt: string | null;
};

/** Customers holding points, richest first. */
export async function listRewards(limit = 200): Promise<AdminRewardRow[]> {
  const totals = await db.customerReward.groupBy({
    by: ["customer_id"],
    _sum: { points: true },
    _max: { date_added: true },
    orderBy: { _sum: { points: "desc" } },
    take: limit,
  });
  if (totals.length === 0) return [];
  const customers = await db.customer.findMany({
    where: { customer_id: { in: totals.map((row) => row.customer_id) } },
    select: { customer_id: true, firstname: true, lastname: true, email: true },
  });
  const byId = new Map(customers.map((row) => [row.customer_id, row]));
  return totals
    .filter((row) => row.customer_id > 0)
    .map((row) => {
      const customer = byId.get(row.customer_id);
      return {
        customerId: row.customer_id,
        name: customer ? `${customer.firstname} ${customer.lastname}`.trim() : "",
        email: customer?.email ?? "",
        points: row._sum.points ?? 0,
        lastAt: row._max.date_added ? row._max.date_added.toISOString() : null,
      };
    });
}

/** Adds points, or takes them away with a negative number. */
export async function addRewardPoints(customerId: number, points: number, description: string): Promise<void> {
  await db.customerReward.create({
    data: {
      customer_id: customerId,
      order_id: 0,
      description,
      points,
      date_added: new Date(),
    },
  });
}

/** One customer's point history, newest first. */
export async function customerRewardHistory(customerId: number) {
  const rows = await db.customerReward.findMany({
    where: { customer_id: customerId },
    orderBy: { customer_reward_id: "desc" },
    take: 100,
    select: { customer_reward_id: true, description: true, points: true, order_id: true, date_added: true },
  });
  return rows.map((row) => ({
    id: row.customer_reward_id,
    description: row.description,
    points: row.points,
    orderId: row.order_id,
    at: row.date_added.toISOString(),
  }));
}
