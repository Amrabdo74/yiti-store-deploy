import { db } from "../common/db";
import { apiError } from "../common/errors";

/**
 * The store's own system lists: installed modifications and the event hooks.
 *
 * A modification is a row the extension installer writes (name, author, version,
 * status); it is switched on and off here, never typed in, because its XML is
 * what the store actually runs. An event is a code with a trigger and an action,
 * and the old admin edits its status and sort order.
 */
export type ModificationRow = {
  id: number;
  name: string;
  author: string;
  version: string;
  status: boolean;
  dateAdded: string;
};

export type EventRow = { id: number; code: string; status: boolean; sortOrder: number };

export async function modificationRows(): Promise<ModificationRow[]> {
  const rows = await db.modification.findMany({
    select: { modification_id: true, name: true, author: true, version: true, status: true, date_added: true },
    orderBy: { modification_id: "asc" },
    take: 200,
  });
  return rows.map((row) => ({
    id: row.modification_id,
    name: row.name,
    author: row.author,
    version: row.version,
    status: row.status,
    dateAdded: row.date_added.toISOString(),
  }));
}

export async function setModificationStatus(id: number, status: boolean): Promise<void> {
  const row = await db.modification.findUnique({ where: { modification_id: id }, select: { modification_id: true } });
  if (!row) throw apiError(404, "not_found", "التعديل مش موجود.");
  await db.modification.update({ where: { modification_id: id }, data: { status } });
}

export async function deleteModification(id: number): Promise<void> {
  await db.modification.delete({ where: { modification_id: id } });
}

export async function eventRows(): Promise<EventRow[]> {
  const rows = await db.event.findMany({
    select: { event_id: true, code: true, status: true, sort_order: true },
    orderBy: [{ sort_order: "asc" }, { event_id: "asc" }],
    take: 300,
  });
  return rows.map((row) => ({ id: row.event_id, code: row.code, status: row.status, sortOrder: row.sort_order }));
}

export async function createEvent(code: string, sortOrder = 0): Promise<number> {
  const row = await db.event.create({
    data: { code, trigger: "", action: "", status: true, sort_order: sortOrder },
    select: { event_id: true },
  });
  return row.event_id;
}

export async function updateEvent(id: number, input: { code?: string; status?: boolean; sortOrder?: number }): Promise<void> {
  const row = await db.event.findUnique({ where: { event_id: id }, select: { event_id: true } });
  if (!row) throw apiError(404, "not_found", "الحدث مش موجود.");
  await db.event.update({
    where: { event_id: id },
    data: {
      ...(input.code !== undefined ? { code: input.code } : {}),
      ...(input.status !== undefined ? { status: input.status } : {}),
      ...(input.sortOrder !== undefined ? { sort_order: input.sortOrder } : {}),
    },
  });
}

export async function deleteEvent(id: number): Promise<void> {
  await db.event.delete({ where: { event_id: id } });
}
