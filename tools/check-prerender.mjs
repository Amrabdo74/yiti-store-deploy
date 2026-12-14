#!/usr/bin/env node
/**
 * Pre-push guard: a route that reads runtime data must say so, or `next build`
 * fails at the prerender step and every deployment after it fails too.
 *
 * It has caught two shapes so far. The first was a page calling redirect()
 * without `export const instant = false`. The second was a layout that started
 * reading the database — the store layout fetching the currency table — which
 * turned every page under it into a blocking route and took /ar/wishlist and
 * /ar/compare down with it at export time. A shared component reading live data
 * fails the same way, so the rule covers layouts as well as pages, and a page is
 * covered when it or any layout above it declares the export.
 *
 * "Reads runtime data" means any of: redirect(), cookies(), headers(),
 * connection(), a direct apiFetch or loadStoreData call, or an await on a
 * helper imported from lib/api or a lib session module (adminState,
 * getVendorProfile, listCurrencies and the rest).
 *
 * Exit code 1 when an uncovered route is found, so it can gate a push.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";

const ROOT = new URL("../apps/web/app/", import.meta.url).pathname.replace(/\/$/, "");
const RUNTIME = /\b(redirect|cookies|headers|connection)\s*\(|\b(apiFetch|loadStoreData)\s*\(/;
const GUARD = /export\s+const\s+instant\s*=\s*false/;

/**
 * Routes that must never be exported statically. They read the visitor's own
 * state (cart, session, saved lists) and the build has already died on two of
 * them; listing them by name means a rename or a deleted guard fails here
 * rather than on the host.
 */
const REQUIRED_DYNAMIC = [
  "app/[locale]/(store)/cart/page.tsx",
  "app/[locale]/(store)/checkout/page.tsx",
  "app/[locale]/(store)/compare/page.tsx",
  "app/[locale]/(store)/wishlist/page.tsx",
  "app/[locale]/(store)/account/(secure)/page.tsx",
];

/** Helpers from the data layer count as runtime reads wherever they are awaited. */
function readsDataLayer(source) {
  const names = [];
  const importRe = /import\s*(?:type\s*)?\{([^}]*)\}\s*from\s*"(@\/lib\/[^"]+)"/g;
  let match;
  while ((match = importRe.exec(source)) !== null) {
    const [, specifiers, from] = match;
    if (!/\/lib\/(api|.*session)/.test(from)) continue;
    for (const spec of specifiers.split(",")) {
      const name = spec.split(/\s+as\s+/).pop().trim();
      if (/^[A-Za-z_$][\w$]*$/.test(name)) names.push(name);
    }
  }
  return names.some((name) => new RegExp(`\\bawait\\s+${name}\\s*\\(`).test(source));
}

function* routes(dir) {
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) yield* routes(path);
    else if (entry === "page.tsx" || entry === "layout.tsx") yield path;
  }
}

const files = [...routes(ROOT)];
const guardedDirs = new Set();
for (const file of files) {
  if (!file.endsWith("layout.tsx")) continue;
  if (GUARD.test(readFileSync(file, "utf8"))) guardedDirs.add(dirname(file));
}

/** True when the route itself, or a layout above it, declares the export. */
function covered(file) {
  if (GUARD.test(readFileSync(file, "utf8"))) return true;
  let dir = dirname(file);
  while (dir.startsWith(`${ROOT}/`)) {
    if (guardedDirs.has(dir)) return true;
    dir = dirname(dir);
  }
  return false;
}

const missing = [];
const absent = [];
for (const file of files) {
  const source = readFileSync(file, "utf8");
  if (!RUNTIME.test(source) && !readsDataLayer(source)) continue;
  if (!covered(file)) missing.push(relative(ROOT, file));
}
for (const route of REQUIRED_DYNAMIC) {
  const file = join(ROOT, relative("app", route));
  let exists = true;
  try {
    statSync(file);
  } catch {
    exists = false;
  }
  if (!exists || !covered(file)) absent.push(route);
}
if (absent.length > 0) {
  console.error("These routes must stay render-on-demand but are missing, or are no longer");
  console.error("covered by `export const instant = false;`:\n");
  for (const route of absent) console.error(`  ${route}`);
  console.error("\nRestore the route or its guard, and update REQUIRED_DYNAMIC if it moved.");
  process.exit(1);
}

if (missing.length > 0) {
  console.error("These routes read runtime data and no layout above them declares");
  console.error("`export const instant = false;`, so the production build will fail");
  console.error("while prerendering them:\n");
  for (const file of missing.sort()) console.error(`  app/${file}`);
  console.error("\nAdd the export to the route or to the layout that reads the data.");
  process.exit(1);
}
console.log(
  `prerender guard: every route that reads runtime data is covered (${files.length} pages and layouts checked)`,
);
