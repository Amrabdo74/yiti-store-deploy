import { db } from "../common/db";

/**
 * نسخة احتياطية: the store's tables and a dump of the ones the admin ticks.
 *
 * The dump is written the way mysqldump writes one — DROP, CREATE, then INSERTs —
 * so it can be fed back to MySQL as it is. Only tables that exist are read, and a
 * table larger than the row cap says so in the dump itself instead of passing for
 * complete.
 */
/**
 * Nothing is capped. A dump that stops early looks complete to whoever restores it,
 * so a table is read to its last row or the export fails and names the table.
 */
const PAGE = 500;

export async function listBackupTables(): Promise<{ name: string; rows: number }[]> {
  const rows = await db.$queryRawUnsafe<Record<string, unknown>[]>("SHOW TABLES");
  const names = rows
    .map((row) => String(Object.values(row)[0] ?? ""))
    .filter((name) => name !== "");
  const out: { name: string; rows: number }[] = [];
  for (const name of names) {
    if (!/^[A-Za-z0-9_]+$/.test(name)) continue;
    const [counted] = await db.$queryRawUnsafe<{ total: bigint }[]>(
      `SELECT COUNT(*) AS total FROM \`${name}\``,
    );
    out.push({ name, rows: Number(counted?.total ?? 0) });
  }
  return out.sort((a, b) => a.name.localeCompare(b.name));
}

function sqlValue(value: unknown): string {
  if (value === null || value === undefined) return "NULL";
  if (typeof value === "number") return Number.isFinite(value) ? String(value) : "NULL";
  if (typeof value === "bigint") return String(value);
  if (typeof value === "boolean") return value ? "1" : "0";
  if (value instanceof Date) {
    // UTC, because the driver hands dates back as UTC and a local-time dump would shift them.
    const pad = (n: number) => String(n).padStart(2, "0");
    return `'${value.getUTCFullYear()}-${pad(value.getUTCMonth() + 1)}-${pad(value.getUTCDate())} ${pad(value.getUTCHours())}:${pad(value.getUTCMinutes())}:${pad(value.getUTCSeconds())}'`;
  }
  if (value && typeof value === "object" && typeof (value as { toFixed?: unknown }).toFixed === "function") {
    return String(value);
  }
  if (Buffer.isBuffer(value)) return `0x${value.toString("hex")}`;
  if (typeof value === "object") return `'${JSON.stringify(value).replace(/\\/g, "\\\\").replace(/'/g, "''")}'`;
  return `'${String(value).replace(/\\/g, "\\\\").replace(/'/g, "''")}'`;
}

/** Throws, naming the table, when a table cannot be read — before anything is streamed. */
export async function checkTablesReadable(tables: string[]): Promise<string[]> {
  const known = new Set((await listBackupTables()).map((row) => row.name));
  const wanted = tables.filter((name) => known.has(name));
  for (const table of wanted) {
    try {
      await db.$queryRawUnsafe<Record<string, unknown>[]>(`SELECT * FROM \`${table}\` LIMIT 1`);
    } catch (failure) {
      const reason = failure instanceof Error ? failure.message : String(failure);
      throw new Error(`\`${table}\`: ${reason}`);
    }
  }
  return wanted;
}

/**
 * The dump, written table by table and page by page so a large catalogue never has to
 * sit in memory at once. A failure part-way throws; the caller aborts the download
 * instead of handing over a file that looks finished.
 */
export async function* dumpStream(tables: string[]): AsyncGenerator<string> {
  yield [
    "-- نسخة احتياطية من قاعدة بيانات المتجر",
    `-- ${new Date().toISOString()}`,
    "SET NAMES utf8mb4;",
    "SET FOREIGN_KEY_CHECKS=0;",
    "",
    "",
  ].join("\n");

  for (const table of tables) {
    const [created] = await db.$queryRawUnsafe<Record<string, unknown>[]>(`SHOW CREATE TABLE \`${table}\``);
    const create = String(created?.["Create Table"] ?? "");
    if (!create) throw new Error(`\`${table}\`: SHOW CREATE TABLE returned nothing`);
    yield `DROP TABLE IF EXISTS \`${table}\`;\n${create};\n\n`;

    let offset = 0;
    for (;;) {
      const rows = await db.$queryRawUnsafe<Record<string, unknown>[]>(
        `SELECT * FROM \`${table}\` LIMIT ${PAGE} OFFSET ${offset}`,
      );
      if (rows.length === 0) break;
      const chunk = rows
        .map((row) => `INSERT INTO \`${table}\` VALUES (${Object.values(row).map(sqlValue).join(",")});`)
        .join("\n");
      yield `${chunk}\n`;
      offset += rows.length;
      if (rows.length < PAGE) break;
    }
    yield "\n";
  }

  yield "SET FOREIGN_KEY_CHECKS=1;\n";
}
