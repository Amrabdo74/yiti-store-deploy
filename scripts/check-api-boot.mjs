#!/usr/bin/env node
/**
 * Boots the built API and asks it for /api/health.
 *
 * The API once shipped with a module that could not resolve its dependency:
 * the build passed, the deploy succeeded, and every route answered 503 because
 * the app never started. This runs the same built output locally, so a broken
 * module graph fails here instead of on the live host.
 *
 * Usage: node scripts/check-api-boot.mjs [port]
 */
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { setTimeout as wait } from "node:timers/promises";

const port = Number(process.argv[2] ?? 4011);
const entry = "apps/api/dist/main.js";

if (!existsSync(entry)) {
  console.error(`missing ${entry} — run the API build first`);
  process.exit(1);
}

const child = spawn(process.execPath, [entry], {
  env: {
    ...process.env,
    PORT: String(port),
    // Boot does not need a reachable database: every query is lazy.
    DATABASE_URL: process.env.DATABASE_URL ?? "mysql://boot:check@127.0.0.1:1/none",
    AUTH_SECRET: process.env.AUTH_SECRET ?? "boot-check-secret-0123456789",
  },
  stdio: ["ignore", "pipe", "pipe"],
});

let output = "";
child.stdout.on("data", (chunk) => (output += chunk.toString()));
child.stderr.on("data", (chunk) => (output += chunk.toString()));

let failed = false;
try {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    await wait(250);
    if (child.exitCode !== null) break;
    try {
      const response = await fetch(`http://127.0.0.1:${port}/api/health`);
      if (response.ok) {
        console.log(`api booted: ${await response.text()}`);
        process.exitCode = 0;
        failed = false;
        child.kill();
        process.exit(0);
      }
    } catch {
      // not listening yet
    }
  }
  failed = true;
  process.exitCode = 1;
  console.error("api did not answer /api/health within 10s");
} finally {
  if (failed) {
    console.error(output.split("\n").slice(-25).join("\n"));
  }
  child.kill();
}
