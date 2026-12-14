import { db } from "../common/db";

/**
 * نسخة احتياطية: the store's tables and a dump of the ones the admin ticks.
 *
 * The dump is written the way mysqldump writes one — DROP, CREATE, then INSERTs —
 * so it can be fed back to MySQL as it is. Only tables that exist are read, and a
 * table larger than the row cap says so in the dump itself instead of passing for
 * complete.
 */
const ROW_CAP = 5000;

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

export async function dumpTables(
  tables: string[],
): Promise<{ sql: string; truncated: string[]; failed: string[] }> {
  const known = new Set((await listBackupTables()).map((row) => row.name));
  const wanted = tables.filter((name) => known.has(name));
  if (wanted.length === 0) return { sql: "", truncated: [], failed: [] };

  const lines: string[] = [
    "-- نسخة احتياطية من قاعدة بيانات المتجر",
    `-- ${new Date().toISOString()}`,
    "SET NAMES utf8mb4;",
    "SET FOREIGN_KEY_CHECKS=0;",
    "",
  ];
  const truncated: string[] = [];
  const failed: string[] = [];

  for (const table of wanted) {
    try {
    const [created] = await db.$queryRawUnsafe<Record<string, unknown>[]>(`SHOW CREATE TABLE \`${table}\``);
    const create = String(created?.["Create Table"] ?? "");
    if (!create) continue;
    lines.push(`DROP TABLE IF EXISTS \`${table}\`;`, `${create};`, "");

    let offset = 0;
    let written = 0;
    for (;;) {
      const rows = await db.$queryRawUnsafe<Record<string, unknown>[]>(
        `SELECT * FROM \`${table}\` LIMIT 500 OFFSET ${offset}`,
      );
      if (rows.length === 0) break;
      for (const row of rows) {
        if (written >= ROW_CAP) break;
        lines.push(`INSERT INTO \`${table}\` VALUES (${Object.values(row).map(sqlValue).join(",")});`);
        written += 1;
      }
      offset += rows.length;
      if (written >= ROW_CAP || rows.length < 500) break;
    }
    if (written >= ROW_CAP) {
      truncated.push(table);
      lines.push(`-- \`${table}\`: stopped at ${ROW_CAP} rows, the table holds more`);
    }
    lines.push("");
    } catch {
      // A table the driver cannot read (a zero date, a column type it refuses) is named in
      // the dump instead of passing for a table that came out whole.
      failed.push(table);
      lines.push(`-- \`${table}\`: not readable, this table is missing from the dump`, "");
    }
  }

  lines.push("SET FOREIGN_KEY_CHECKS=1;", "");
  return { sql: lines.join("\n"), truncated, failed };
}
