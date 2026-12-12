import { db } from "../common/db";

/**
 * The customer's own history tables, read only.
 *
 * The old store keeps downloads, reward points and transactions in their own
 * tables, and the newsletter is a flag on the customer row. A fresh database may
 * not have every one of those tables yet, so each read asks whether the table is
 * there before touching it and says so when it is not: the account page then
 * shows the same "nothing yet" message the old store shows, instead of an error.
 *
 * Nothing here writes.
 */

export type HistoryTable = {
  table: string;
  exists: boolean;
  count: number;
  items: Record<string, unknown>[];
};

const MAX_ROWS = 20;

async function tableExists(table: string): Promise<boolean> {
  const rows = await db.$queryRaw<{ found: bigint }[]>`
    SELECT COUNT(*) AS found
    FROM information_schema.tables
    WHERE table_schema = DATABASE() AND table_name = ${table}`;
  return Number(rows[0]?.found ?? 0) > 0;
}

async function columnExists(table: string, column: string): Promise<boolean> {
  const rows = await db.$queryRaw<{ found: bigint }[]>`
    SELECT COUNT(*) AS found
    FROM information_schema.columns
    WHERE table_schema = DATABASE() AND table_name = ${table} AND column_name = ${column}`;
  return Number(rows[0]?.found ?? 0) > 0;
}

/** One table's rows for one customer, or the reason there are none. */
async function readTable(table: string, customerId: number): Promise<HistoryTable> {
  if (!(await tableExists(table))) return { table, exists: false, count: 0, items: [] };

  // The rows are returned as they are stored: the columns differ between the
  // old store's versions, and naming a column that is not there would fail the
  // whole page rather than show the customer their own data.
  // The table name is one of this file's own constants, never a request value.
  const rows = await db.$queryRawUnsafe<Record<string, unknown>[]>(
    `SELECT * FROM ${table} WHERE customer_id = ? LIMIT ${MAX_ROWS}`,
    customerId,
  );
  const counted = await db.$queryRawUnsafe<{ total: bigint }[]>(
    `SELECT COUNT(*) AS total FROM ${table} WHERE customer_id = ?`,
    customerId,
  );

  return {
    table,
    exists: true,
    count: Number(counted[0]?.total ?? rows.length),
    items: rows.map((row) => {
      const clean: Record<string, unknown> = {};
      for (const [key, value] of Object.entries(row)) {
        if (value === null || value === undefined) continue;
        if (value instanceof Date) clean[key] = value.toISOString();
        else if (typeof value === "bigint") clean[key] = Number(value);
        else if (typeof value === "object") continue;
        else clean[key] = value;
      }
      return clean;
    }),
  };
}

export async function customerHistory(customerId: number) {
  const [downloads, rewardPoints, transactions] = await Promise.all([
    readTable("oc_customer_download", customerId),
    readTable("oc_customer_reward", customerId),
    readTable("oc_customer_transaction", customerId),
  ]);

  // The newsletter is a switch on the customer row, not a table of its own.
  let newsletter: { available: boolean; subscribed: boolean | null } = { available: false, subscribed: null };
  if (await columnExists("oc_customer", "newsletter")) {
    const rows = await db.$queryRaw<{ newsletter: number | null }[]>`
      SELECT newsletter FROM oc_customer WHERE customer_id = ${customerId} LIMIT 1`;
    newsletter = { available: true, subscribed: Number(rows[0]?.newsletter ?? 0) === 1 };
  }

  return { downloads, rewardPoints, transactions, newsletter };
}
