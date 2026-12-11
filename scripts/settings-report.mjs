#!/usr/bin/env node
/**
 * Prints which store settings exist, without ever printing a secret.
 *
 * Run it where the database is reachable:
 *
 *   DATABASE_URL='postgres://...' node scripts/settings-report.mjs
 *
 * Secret keys are reported as "set (length N)" only. Everything else is printed
 * as-is so the non-secret values (costs, statuses, modes) can be copied into the
 * project's environment.
 */
import { PrismaClient } from "@prisma/client";

const SECRET = /secret|password|username|token|key$/i;
const CODES = ["payment_thawani", "module_waclient", "shipping_flat", "config"];

const prisma = new PrismaClient();

try {
  const rows = await prisma.setting.findMany({
    where: { code: { in: CODES } },
    select: { code: true, key: true, value: true },
    orderBy: [{ code: "asc" }, { key: "asc" }],
  });

  let lastCode = "";
  for (const row of rows) {
    if (row.code !== lastCode) {
      console.log(`\n[${row.code}]`);
      lastCode = row.code;
    }
    const secret = SECRET.test(row.key);
    const shown = secret
      ? row.value === ""
        ? "EMPTY"
        : `set (length ${row.value.length})`
      : row.value;
    console.log(`  ${row.key} = ${shown}`);
  }

  console.log(`\n${rows.length} rows across ${CODES.join(", ")}. Secrets are shown as length only.`);
} catch (error) {
  console.error(`cannot read settings: ${error instanceof Error ? error.message : error}`);
  process.exit(2);
} finally {
  await prisma.$disconnect();
}
