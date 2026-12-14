#!/usr/bin/env node
/**
 * Pre-push guard: a page that reads runtime data must say so, or `next build`
 * fails at the prerender step and every deployment after it fails too.
 *
 * The build died once on exactly this: /admin/tax-classes called redirect()
 * without `export const instant = false`, and hPanel showed the queue as
 * «مبنى» for two hours without ever saying the build had failed.
 *
 * Rule: any app/**\/page.tsx that calls redirect(), cookies(), headers(), or
 * connection() must export `const instant = false`. notFound() is left out: a
 * dynamic route may call it while still being prerenderable.
 * Exit code 1 when a page is missing it, so it can gate a push.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const ROOT = new URL("../apps/web/app/", import.meta.url).pathname;
const RUNTIME = /\b(redirect|cookies|headers|connection)\s*\(/;
const GUARD = /export\s+const\s+instant\s*=\s*false/;

function* pages(dir) {
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) yield* pages(path);
    else if (entry === "page.tsx") yield path;
  }
}

const missing = [];
for (const file of pages(ROOT)) {
  const source = readFileSync(file, "utf8");
  if (RUNTIME.test(source) && !GUARD.test(source)) missing.push(file.replace(ROOT, "app/"));
}

if (missing.length > 0) {
  console.error("These pages read runtime data and are missing `export const instant = false;`,");
  console.error("so the production build will fail while prerendering them:\n");
  for (const file of missing) console.error(`  ${file}`);
  console.error("\nAdd the export to each one before pushing.");
  process.exit(1);
}
console.log("prerender guard: every page that reads runtime data declares instant = false");
