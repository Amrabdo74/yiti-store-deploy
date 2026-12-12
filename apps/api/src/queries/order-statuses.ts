import { db } from "../common/db";
import { getLanguages } from "../queries/languages";

/**
 * The statuses an order moves through.
 *
 * The old store keeps one row per language under the same status id, so a
 * status is created here once and named in each language the store runs. A
 * status that orders still sit in cannot be removed.
 */

export type AdminStatusRow = {
  id: number;
  name: string;
  names: { languageId: number; languageCode: string; name: string }[];
  orderCount: number;
};

export async function listOrderStatuses(): Promise<AdminStatusRow[]> {
  const [rows, counts, languages] = await Promise.all([
    db.orderStatus.findMany({ orderBy: [{ order_status_id: "asc" }, { language_id: "asc" }] }),
    db.order.groupBy({ by: ["order_status_id"], _count: { order_id: true } }),
    getLanguages(),
  ]);
  const countById = new Map(counts.map((row) => [row.order_status_id, row._count.order_id]));
  const codeById = new Map(languages.map((language) => [language.id, language.code]));

  const byId = new Map<number, AdminStatusRow>();
  for (const row of rows) {
    const entry = byId.get(row.order_status_id) ?? {
      id: row.order_status_id,
      name: "",
      names: [],
      orderCount: countById.get(row.order_status_id) ?? 0,
    };
    entry.names.push({
      languageId: row.language_id,
      languageCode: codeById.get(row.language_id) ?? "",
      name: row.name,
    });
    if (entry.name === "") entry.name = row.name;
    byId.set(row.order_status_id, entry);
  }
  return Array.from(byId.values());
}

/** Creates a status and names it in every language the store runs. */
export async function createOrderStatus(name: string): Promise<number> {
  const languages = await getLanguages();
  if (languages.length === 0) throw new Error("no language");
  const created = await db.orderStatus.create({
    data: { language_id: languages[0].id, name },
    select: { order_status_id: true },
  });
  for (const language of languages.slice(1)) {
    await db.orderStatus.create({
      data: { order_status_id: created.order_status_id, language_id: language.id, name },
    });
  }
  return created.order_status_id;
}

export async function renameOrderStatus(id: number, name: string): Promise<void> {
  await db.orderStatus.updateMany({ where: { order_status_id: id }, data: { name } });
}

export async function deleteOrderStatus(id: number): Promise<void> {
  const used = await db.order.count({ where: { order_status_id: id } });
  if (used > 0) throw new Error("status-in-use");
  await db.orderStatus.deleteMany({ where: { order_status_id: id } });
}
