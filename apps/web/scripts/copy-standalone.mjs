/**
 * Completes the standalone build.
 *
 * `output: "standalone"` writes a server.js and the traced node_modules, but
 * it leaves out the two folders Next serves as static files: `.next/static`
 * and `public`. A host that runs the standalone server directly would answer
 * every stylesheet and script request with 404, so they are copied next to the
 * server here, at build time, instead of being remembered as a manual step.
 */
import { cp, access } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const appDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const serverDir = path.join(appDir, ".next", "standalone", "apps", "web");

async function exists(target) {
  try {
    await access(target);
    return true;
  } catch {
    return false;
  }
}

if (!(await exists(path.join(serverDir, "server.js")))) {
  console.error(`copy-standalone: no server.js at ${serverDir}; is output: "standalone" set?`);
  process.exit(1);
}

await cp(path.join(appDir, ".next", "static"), path.join(serverDir, ".next", "static"), {
  recursive: true,
});

const publicDir = path.join(appDir, "public");
if (await exists(publicDir)) {
  await cp(publicDir, path.join(serverDir, "public"), { recursive: true });
}

console.log(`copy-standalone: static assets copied into ${serverDir}`);
