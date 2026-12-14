#!/usr/bin/env node
/**
 * Work queue for the zero-date class.
 *
 * The old MySQL data writes `0000-00-00 00:00:00` for "never" (see
 * apps/api/src/common/old-dates.ts), and Prisma throws when it reads one into a
 * DateTime — the whole query fails, so one bad row hides a screen. This lists every
 * Prisma read of a carried-over table that pulls a date column straight through:
 * either it names a date field in `select`, or it names no `select` at all and takes
 * the whole row.
 *
 * It is a queue, not a gate: run it, take the next item, move that read onto
 * `oldDateSql` in a `$queryRaw`, and the line disappears. `--strict` makes it exit 1
 * when anything is left.
 *
 * Most of these are latent: a read only throws when the row it touches actually holds
 * the zero. ZERO_ROWS below is the measured count per column (read-only, 2026-12-14), so
 * the list is sorted with the reads that can fail today at the top, marked LIVE.
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const ROOT = new URL("..", import.meta.url).pathname.replace(/\/$/, "");
const SCHEMA = join(ROOT, "apps/api/prisma/schema");
const SOURCE = join(ROOT, "apps/api/src");

/** model -> date fields, for models whose table is carried over from the old store. */
const datesByModel = new Map();
for (const file of readdirSync(SCHEMA).filter((name) => name.endsWith(".prisma"))) {
  const text = readFileSync(join(SCHEMA, file), "utf8");
  for (const match of text.matchAll(/model (\w+) \{(.*?)\n\}/gs)) {
    const [, model, body] = match;
    const table = /@@map\("([^"]+)"\)/.exec(body);
    if (!table || !table[1].startsWith("oc_")) continue;
    const fields = [...body.matchAll(/^\s+(\w+)\s+DateTime\??/gm)].map((row) => row[1]);
    if (fields.length > 0) datesByModel.set(model.toLowerCase(), { model, table: table[1], fields });
  }
}

function* sources(dir) {
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) yield* sources(path);
    else if (entry.endsWith(".ts") && !entry.endsWith(".d.ts")) yield path;
  }
}

/** The text of one call, from its opening paren to the matching one. */
function callAt(text, open) {
  let depth = 0;
  for (let i = open; i < text.length; i += 1) {
    if (text[i] === "(") depth += 1;
    else if (text[i] === ")") {
      depth -= 1;
      if (depth === 0) return text.slice(open, i + 1);
    }
  }
  return text.slice(open);
}

/** Measured 2026-12-14 against the live database; re-count when the data changes. */
const ZERO_ROWS = {
  "product.date_available": 731,
  "product.date_modified": 69,
  "coupon.date_end": 37,
  "coupon.date_start": 1,
  "purpletreevendorsellerplan.new_end_date": 12,
  "purpletreevendorsellerplan.end_date": 10,
};

const CALL = /db\.(\w+)\.(findMany|findFirst|findUnique|findUniqueOrThrow|findFirstOrThrow)\s*\(/g;
const offenders = [];
for (const file of sources(SOURCE)) {
  const text = readFileSync(file, "utf8");
  for (const match of text.matchAll(CALL)) {
    const model = match[1].toLowerCase();
    const known = datesByModel.get(model);
    if (!known) continue;
    const call = callAt(text, match.index + match[0].length - 1);
    const named = known.fields.filter((field) => new RegExp(`\\b${field}\\s*:`).test(call));
    const select = /\bselect\s*:/.test(call);
    const line = text.slice(0, match.index).split("\n").length;
    if (named.length > 0 || !select) {
      const fields = named.length > 0 ? named : known.fields;
      const liveRows = fields.reduce(
        (sum, field) => sum + (ZERO_ROWS[`${known.table.replace(/^oc_/, "")}.${field}`] ?? 0),
        0,
      );
      offenders.push({
        where: `${relative(ROOT, file)}:${line}`,
        model: known.model,
        fields: named.length > 0 ? named.join(", ") : "whole row (no select)",
        liveRows,
      });
    }
  }
}

if (offenders.length === 0) {
  console.log("old dates: no Prisma read takes a carried-over date column straight through");
  process.exit(0);
}
offenders.sort((a, b) => b.liveRows - a.liveRows);
const live = offenders.filter((row) => row.liveRows > 0);
console.error(`${offenders.length} Prisma reads take a carried-over date column straight through;`);
console.error(`${live.length} of them touch a column that actually holds zeros today (LIVE).`);
console.error("A row holding 0000-00-00 makes each of them throw; move them onto oldDateSql:\n");
for (const row of offenders.slice(0, 60)) {
  const mark = row.liveRows > 0 ? `LIVE (${row.liveRows} rows)` : "latent";
  console.error(`  ${mark.padEnd(16)} ${row.where}  ${row.model}  ${row.fields}`);
}
if (offenders.length > 60) console.error(`  … and ${offenders.length - 60} more`);
process.exit(process.argv.includes("--strict") ? 1 : 0);
