/**
 * The one place the web app talks to the API.
 *
 * The web holds no database client: every read and write goes over HTTP to
 * API_URL, server-side, so the browser never sees an internal address.
 */

import { logFailure } from "../log";

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly problems?: string[];

  constructor(status: number, code: string, message: string, problems?: string[]) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.problems = problems;
  }
}

/**
 * Where the API is.
 *
 * `API_URL` is the normal source. Two fallbacks exist because a host can hand
 * its variables to the build step and not to the running process:
 *
 * - `API_INTERNAL_URL`, for a host where the public hostname is not reachable
 *   from the app itself.
 * - `YITI_BUILD_API_URL`, which next.config.ts bakes in from `API_URL` at build
 *   time, so a build-only variable still reaches the server.
 */
const RUNTIME_BASE = (process.env.API_INTERNAL_URL || process.env.API_URL || "").trim();
const BUILD_BASE = (process.env.YITI_BUILD_API_URL ?? "").trim();
/**
 * The store's own service, as the last resort in production.
 *
 * A host can run the build without the variable and the server without it too;
 * the storefront then answers every page with no data, and the dashboard cannot
 * sign anyone in - which is exactly what a live site must never do silently.
 * The address is this store's fixed API host, not a guess: it is where the
 * deploy publishes the service.
 */
const STORE_API = "https://informed-blueviolet-cormorant-93.hostingersite.com";
const FALLBACK = process.env.NODE_ENV === "production" ? STORE_API : "http://localhost:4000";
const BASE_URL = (RUNTIME_BASE || BUILD_BASE || FALLBACK).replace(/\/+$/, "");

let announced = false;

/** Says once, in the server log, which API address the app is actually using. */
function announceBaseUrl(): void {
  if (announced) return;
  announced = true;
  const source = RUNTIME_BASE ? "runtime env" : BUILD_BASE ? "baked at build" : "default";
  console.log(`[web] api base: ${BASE_URL} (${source})`);
}

type Query = Record<string, string | number | boolean | undefined | null | (string | number)[]>;

type RequestOptions = {
  method?: "GET" | "POST" | "DELETE";
  body?: unknown;
  token?: string | null;
  query?: Query;
};

/** The API's own address, for the few calls that send a body apiFetch cannot build. */
export function apiBase(): string {
  announceBaseUrl();
  return BASE_URL;
}

function buildUrl(path: string, query?: Query): string {
  const url = new URL(BASE_URL + path);
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined || value === null || value === "") continue;
      // A list travels as one comma-separated value, the shape the API reads.
      const flat = Array.isArray(value) ? value.join(",") : String(value);
      if (flat === "") continue;
      url.searchParams.set(key, flat);
    }
  }
  return url.toString();
}

export async function apiFetch<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = { accept: "application/json" };
  if (options.body !== undefined) headers["content-type"] = "application/json";
  if (options.token) headers.authorization = `Bearer ${options.token}`;

  announceBaseUrl();

  let response: Response;
  try {
    response = await fetch(buildUrl(path, options.query), {
      method: options.method ?? "GET",
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      // Store data is per-request; a cached copy would show stale prices.
      cache: "no-store",
      // A call that never answers must not leave a button spinning forever.
      signal: AbortSignal.timeout(15_000),
    });
  } catch (error) {
    // The path, never the query: a search term is the visitor's own text.
    logFailure(`api:fetch ${options.method ?? "GET"} ${BASE_URL}${path}`, error);
    throw new ApiError(503, "api_unreachable", "تعذّر الوصول لخدمة المتجر.");
  }

  const raw = await response.text();
  const payload: unknown = raw === "" ? null : safeJson(raw);

  if (!response.ok) {
    const body = (payload ?? {}) as { code?: string; message?: string; problems?: string[] };
    throw new ApiError(
      response.status,
      body.code ?? "request_failed",
      body.message ?? "تعذّر تنفيذ الطلب.",
      body.problems,
    );
  }

  return payload as T;
}

function safeJson(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}
