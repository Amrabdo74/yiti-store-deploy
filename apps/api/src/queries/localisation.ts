import { db } from "../common/db";
import { getLanguages } from "../queries/languages";

/**
 * The three return look-up lists.
 *
 * Each is one row per language under the same id, exactly like the order
 * statuses, so a name is written once and appears in every language the store
 * runs. A value that a return still points at cannot be removed.
 */

export type LookupRow = {
  id: number;
  name: string;
  names: { languageId: number; languageCode: string; name: string }[];
  usedBy: number;
};

type Table = "reason" | "action" | "status";

const MODELS = {
  reason: () => db.returnReason,
  action: () => db.returnAction,
  status: () => db.returnStatus,
} as const;

const IDS = {
  reason: "return_reason_id",
  action: "return_action_id",
  status: "return_status_id",
} as const;

/** How many rows in the store still point at a value, so the screen can refuse to delete it. */
async function usageCount(table: Table, id: number): Promise<number> {
  if (table === "reason") return db.return.count({ where: { return_reason_id: id } });
  if (table === "action") return db.return.count({ where: { return_action_id: id } });
  return db.return.count({ where: { return_status_id: id } });
}

export async function listLookup(table: Table): Promise<LookupRow[]> {
  const idField = IDS[table];
  const rows = await (MODELS[table]() as any).findMany({ orderBy: [{ [idField]: "asc" }, { language_id: "asc" }] });
  const languages = await getLanguages();
  const codeById = new Map(languages.map((language) => [language.id, language.code]));
  const byId = new Map<number, LookupRow>();
  for (const row of rows) {
    const id = Number(row[idField]);
    const entry = byId.get(id) ?? { id, name: "", names: [], usedBy: 0 };
    entry.names.push({ languageId: row.language_id, languageCode: codeById.get(row.language_id) ?? "", name: row.name });
    if (entry.name === "") entry.name = row.name;
    byId.set(id, entry);
  }
  const list = Array.from(byId.values());
  for (const entry of list) entry.usedBy = await usageCount(table, entry.id);
  return list;
}

export async function createLookup(table: Table, name: string): Promise<number> {
  const languages = await getLanguages();
  if (languages.length === 0) throw new Error("no language");
  const model = MODELS[table]() as any;
  const created = await model.create({ data: { language_id: languages[0].id, name } });
  const id = Number(created[IDS[table]]);
  for (const language of languages.slice(1)) {
    await model.create({ data: { [IDS[table]]: id, language_id: language.id, name } });
  }
  return id;
}

export async function renameLookup(table: Table, id: number, name: string): Promise<void> {
  const model = MODELS[table]() as any;
  await model.updateMany({ where: { [IDS[table]]: id }, data: { name } });
}

export async function deleteLookup(table: Table, id: number): Promise<void> {
  const used = await usageCount(table, id);
  if (used > 0) throw new Error("lookup-in-use");
  const model = MODELS[table]() as any;
  await model.deleteMany({ where: { [IDS[table]]: id } });
}
