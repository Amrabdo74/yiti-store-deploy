import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // Hostinger runs the storefront as a plain Node app. The standalone output is
  // a server.js plus only the files it actually needs, so the host never has to
  // install the workspace to start it.
  output: "standalone",
  // In a workspace the build output lives above this app; point the tracer at
  // the repo root so the standalone output is complete.
  outputFileTracingRoot: path.resolve(process.cwd(), "../.."),
  // Baked into the server bundle at build time. Some hosts expose their
  // variables to the build step only; without this the running server would
  // fall back to localhost and every API call would fail.
  env: {
    YITI_BUILD_API_URL: process.env.API_URL ?? "",
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
