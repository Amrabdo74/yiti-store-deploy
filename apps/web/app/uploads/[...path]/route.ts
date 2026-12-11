import { apiBase } from "@/lib/api/client";

/**
 * The store's pictures, on the store's own address.
 *
 * The bytes live on the API server (a folder outside the release, so a deploy
 * never wipes them), and this route serves them from the storefront's own
 * origin. That keeps the page free of the old store's domain and needs no
 * extra environment variable: the API address is the one the app already uses.
 */
export async function GET(_request: Request, context: { params: Promise<{ path: string[] }> }) {
  const { path } = await context.params;
  const clean = path.join("/");
  if (clean === "" || clean.includes("..")) return new Response("Not found", { status: 404 });

  let upstream: Response;
  try {
    upstream = await fetch(`${apiBase()}/uploads/${clean}`, { cache: "no-store" });
  } catch {
    return new Response("Not found", { status: 404 });
  }
  if (!upstream.ok || !upstream.body) return new Response("Not found", { status: 404 });

  const type = upstream.headers.get("content-type") ?? "application/octet-stream";
  return new Response(upstream.body, {
    headers: {
      "content-type": type,
      "cache-control": "public, max-age=31536000, immutable",
    },
  });
}
