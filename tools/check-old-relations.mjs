#!/usr/bin/env node
/**
 * Required relations over carried-over data, the second class after zero dates.
 *
 * Prisma throws `Inconsistent query result: Field <name> is required to return data, got
 * null instead` when a row's required relation points at a record that no longer exists,
 * and the whole batch fails with it. That is what took the seller product screens down:
 * 238 `oc_purpletree_vendor_products` rows pointed at a deleted product.
 *
 * This lists every required relation whose table starts with `oc_`, with the SQL that counts
 * its orphans. Relations over carried-over data should be optional (`Type?`) unless the data
 * is known clean; run the SQL to see whether a given one is.
 *
 *   node tools/check-old-relations.mjs             # list them, annotated with the last counts
 *   node tools/check-old-relations.mjs --optional  # only the ones already declared optional
 *   node tools/check-old-relations.mjs --count     # measure the orphans over ssh, rewrite the snapshot
 *
 * `--count` reads the database credentials from the API site's .env on the server (never from
 * this repo) and runs each relation's count through the same read-only SSH the old source uses.
 * The snapshot lands in tools/old-relation-orphans.json, so the plain listing works offline.
 */
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = new URL("..", import.meta.url).pathname.replace(/\/$/, "");
const SCHEMA = join(ROOT, "apps/api/prisma/schema");

const models = new Map();
for (const file of readdirSync(SCHEMA).filter((name) => name.endsWith(".prisma"))) {
  const text = readFileSync(join(SCHEMA, file), "utf8");
  for (const match of text.matchAll(/model (\w+) \{(.*?)\n\}/gs)) {
    const [, name, body] = match;
    const table = /@@map\("([^"]+)"\)/.exec(body);
    const relations = [];
    for (const row of body.matchAll(/^\s+(\w+)\s+(\w+)(\??)\s+@relation\(([^)]*)\)/gm)) {
      const [, field, type, optional, args] = row;
      const fields = /fields:\s*\[([^\]]+)\]/.exec(args);
      const references = /references:\s*\[([^\]]+)\]/.exec(args);
      if (!fields || !references) continue;
      relations.push({
        field,
        type,
        optional: optional === "?",
        fk: fields[1].split(",")[0].trim(),
        target: references[1].split(",")[0].trim(),
      });
    }
    models.set(name, { name, table: table ? table[1] : name, relations });
  }
}

const rows = [];
for (const model of models.values()) {
  if (!model.table.startsWith("oc_")) continue;
  for (const relation of model.relations) {
    if (process.argv.includes("--optional") !== relation.optional) continue;
    const target = models.get(relation.type);
    rows.push({
      model: model.name,
      table: model.table,
      field: relation.field,
      fk: relation.fk,
      targetTable: target ? target.table : `?${relation.type}`,
      targetColumn: relation.target,
      optional: relation.optional,
    });
  }
}

const SNAPSHOT = join(ROOT, "tools/old-relation-orphans.json");
const measured = existsSync(SNAPSHOT) ? JSON.parse(readFileSync(SNAPSHOT, "utf8")) : {};

if (process.argv.includes("--count")) {
  const HOST = process.env.OLD_DB_HOST || "u278707806@72.62.118.93";
  const KEY = process.env.OLD_DB_KEY || `${process.env.HOME}/.ssh/yiti_old_ro`;
  const ENV_PATH =
    "/home/u278707806/domains/informed-blueviolet-cormorant-93.hostingersite.com/hbuilds/config/.env";
  const query = (sql) => {
    const remote = [
      `E=${ENV_PATH}`,
      'H=$(grep ^DB_HOST $E | cut -d= -f2 | tr -d "\\042\\047")',
      'N=$(grep ^DB_NAME $E | cut -d= -f2 | tr -d "\\042\\047")',
      'U=$(grep ^DB_USER $E | cut -d= -f2 | tr -d "\\042\\047")',
      'P=$(grep ^DB_PASSWORD $E | cut -d= -f2 | tr -d "\\042\\047")',
      `mysql -h"$H" -u"$U" -p"$P" "$N" -N -e "${sql.replace(/"/g, '\\"')}" 2>/dev/null`,
    ].join("; ");
    try {
      return execFileSync("ssh", ["-i", KEY, "-p", "65002", "-o", "BatchMode=yes", HOST, remote], {
        encoding: "utf8",
        timeout: 30_000,
      }).trim();
    } catch {
      return "";
    }
  };

  const counts = {};
  // One remote query per chunk: 189 separate round trips take minutes, a UNION of forty
  // counts takes seconds.
  const chunk = 40;
  for (let index = 0; index < rows.length; index += chunk) {
    const slice = rows.slice(index, index + chunk);
    const sql = slice
      .map(
        (row) =>
          `SELECT '${row.model}.${row.field}' AS rel, COUNT(*) AS n FROM ${row.table} t LEFT JOIN ${row.targetTable} p ON p.${row.targetColumn} = t.${row.fk} WHERE p.${row.targetColumn} IS NULL`,
      )
      .join(" UNION ALL ");
    const out = query(sql);
    for (const line of out.split("\n")) {
      const [rel, value] = line.split("\t");
      if (rel && /^\d+$/.test(value ?? "")) counts[rel.trim()] = Number(value);
    }
  }
  writeFileSync(SNAPSHOT, `${JSON.stringify({ measuredAt: new Date().toISOString().slice(0, 10), counts }, null, 2)}\n`);
  const worst = Object.entries(counts)
    .filter(([, value]) => value > 0)
    .sort((a, b) => b[1] - a[1]);
  console.log(`${Object.keys(counts).length} relations measured, ${worst.length} hold orphan rows:\n`);
  for (const [key, value] of worst) console.log(`  ${String(value).padStart(6)}  ${key}`);
  process.exit(0);
}

if (rows.length === 0) {
  console.log("old relations: nothing to report");
  process.exit(0);
}
const withOrphans = rows.filter((row) => (measured.counts?.[`${row.model}.${row.field}`] ?? 0) > 0);
console.log(
  `${rows.length} ${process.argv.includes("--optional") ? "optional" : "required"} relations on carried-over tables;` +
    ` ${withOrphans.length} hold orphan rows (measured ${measured.measuredAt ?? "never — run --count"}):\n`,
);
withOrphans.sort(
  (a, b) =>
    (measured.counts[`${b.model}.${b.field}`] ?? 0) - (measured.counts[`${a.model}.${a.field}`] ?? 0),
);
for (const row of withOrphans) {
  const count = measured.counts[`${row.model}.${row.field}`];
  console.log(`  ${String(count).padStart(6)}  ${row.model}.${row.field} -> ${row.targetTable}.${row.targetColumn}`);
}
if (process.argv.includes("--all")) {
  for (const row of rows.filter((item) => !withOrphans.includes(item))) {
    console.log(`       -  ${row.model}.${row.field} -> ${row.targetTable}.${row.targetColumn}`);
  }
}
