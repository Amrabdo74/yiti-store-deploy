/**
 * Completes the standalone build.
 *
 * Two things Next leaves for the deployer:
 *
 * 1. `output: "standalone"` writes a server.js and the traced node_modules, but
 *    not the two folders Next serves as static files (`.next/static` and
 *    `public`). A host that runs the standalone server directly would answer
 *    every stylesheet and script request with 404, so they are copied next to
 *    the server here.
 *
 * 2. Packages that Next's own compiled files require directly are linked into
 *    pnpm's virtual store as siblings (`node_modules/.pnpm/next@…/node_modules/
 *    @swc/helpers`). That is a symlink, and a host that copies or archives the
 *    output folder can drop it — the server then dies on
 *    "Cannot find module '@swc/helpers/_/_interop_require_default'". They are
 *    copied in as real directories instead.
 */
import { cp, mkdir, access } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const appDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const standaloneRoot = path.join(appDir, ".next", "standalone");
const serverDir = path.join(standaloneRoot, "apps", "web");

/** Packages the running server requires from outside the app's own imports. */
const RUNTIME_PACKAGES = ["@swc/helpers"];

async function exists(target) {
  try {
    await access(target);
    return true;
  } catch {
    return false;
  }
}

/** The package's real folder in the workspace, following pnpm's symlinks. */
function packageDir(name) {
  const require = createRequire(path.join(appDir, "package.json"));
  return path.dirname(require.resolve(`${name}/package.json`));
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

for (const name of RUNTIME_PACKAGES) {
  // Both places matter: the app folder for anything required from server.js or
  // the app's own chunks, the standalone root for requires made from inside
  // pnpm's virtual store, where Node resolves from the package's real path.
  const targets = [
    path.join(serverDir, "node_modules", name),
    path.join(standaloneRoot, "node_modules", name),
  ];

  for (const target of targets) {
    if (await exists(target)) continue;
    await mkdir(path.dirname(target), { recursive: true });
    await cp(packageDir(name), target, { recursive: true, dereference: true });
    console.log(`copy-standalone: copied ${name} to ${path.relative(appDir, target)}`);
  }
}

console.log(`copy-standalone: done, server at ${serverDir}`);
