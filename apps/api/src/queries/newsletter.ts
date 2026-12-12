import { db } from "../common/db";

/**
 * The newsletter list.
 *
 * Sign-ups land in `oc_journal3_newsletter`, the table the old store's own form
 * wrote to, so the list carries over from the old store instead of starting
 * empty. Nothing here sends anything: a campaign is a separate, deliberate step.
 */
export type AdminSubscriber = {
  id: number;
  email: string;
  name: string;
  ip: string;
};

export async function listSubscribers(limit = 500): Promise<AdminSubscriber[]> {
  const rows = await db.journal3Newsletter.findMany({ orderBy: { newsletter_id: "desc" }, take: limit });
  // The table carries no date column, so the list is newest-first by id only.
  return rows.map((row) => ({
    id: row.newsletter_id,
    email: row.email ?? "",
    name: row.name ?? "",
    ip: row.ip ?? "",
  }));
}

export async function countSubscribers(): Promise<number> {
  return db.journal3Newsletter.count();
}

/** Every address, for a campaign the store owner has approved. */
export async function subscriberEmails(): Promise<string[]> {
  const rows = await db.journal3Newsletter.findMany({ select: { email: true }, orderBy: { newsletter_id: "asc" } });
  return rows.map((row) => row.email ?? "").filter((email) => email !== "");
}

export async function deleteSubscriber(id: number): Promise<void> {
  await db.journal3Newsletter.delete({ where: { newsletter_id: id } });
}
