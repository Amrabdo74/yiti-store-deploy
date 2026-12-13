import { db } from "../common/db";

/**
 * The marketing campaigns the store tracks.
 *
 * The old admin lists them as اسم الحملة · الشفرة · النقرات · الطلبات · تاريخ البداية,
 * and its editor writes the name, a description and the tracking code the
 * campaign's links carry. The click and order counts are read-only here: they
 * are what the storefront recorded, not something an admin types.
 */

export type AdminMarketing = {
  id: number;
  name: string;
  description: string;
  code: string;
  clicks: number;
  orderCount: number;
  dateAdded: string;
};

export type MarketingInput = { name: string; description: string; code: string };

export async function listMarketing(): Promise<AdminMarketing[]> {
  const [rows, orders] = await Promise.all([
    db.marketing.findMany({
      orderBy: { date_added: "desc" },
      select: { marketing_id: true, name: true, description: true, code: true, clicks: true, date_added: true },
    }),
    db.order.groupBy({ by: ["marketing_id"], _count: { order_id: true } }),
  ]);
  const orderById = new Map(orders.map((row) => [row.marketing_id, row._count.order_id]));
  return rows.map((row) => ({
    id: row.marketing_id,
    name: row.name,
    description: row.description,
    code: row.code,
    clicks: row.clicks,
    orderCount: orderById.get(row.marketing_id) ?? 0,
    dateAdded: row.date_added.toISOString(),
  }));
}

export async function createMarketing(input: MarketingInput): Promise<number> {
  const created = await db.marketing.create({
    data: { name: input.name, description: input.description, code: input.code, clicks: 0, date_added: new Date() },
    select: { marketing_id: true },
  });
  return created.marketing_id;
}

export async function updateMarketing(id: number, input: MarketingInput): Promise<void> {
  await db.marketing.update({
    where: { marketing_id: id },
    data: { name: input.name, description: input.description, code: input.code },
  });
}

export async function deleteMarketing(id: number): Promise<void> {
  await db.marketing.delete({ where: { marketing_id: id } });
}
