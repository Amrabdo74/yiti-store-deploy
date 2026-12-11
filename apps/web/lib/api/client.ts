/**
 * The one place the web app talks to the API.
 *
 * The web holds no database client: every read and write goes over HTTP to
 * API_URL, server-side, so the browser never sees an internal address.
 */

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

const BASE_URL = (process.env.API_URL ?? "http://localhost:4000").replace(/\/+$/, "");

type Query = Record<string, string | number | boolean | undefined | null>;

type RequestOptions = {
  method?: "GET" | "POST";
  body?: unknown;
  token?: string | null;
  query?: Query;
};

function buildUrl(path: string, query?: Query): string {
  const url = new URL(BASE_URL + path);
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined || value === null || value === "") continue;
      url.searchParams.set(key, String(value));
    }
  }
  return url.toString();
}

export async function apiFetch<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = { accept: "application/json" };
  if (options.body !== undefined) headers["content-type"] = "application/json";
  if (options.token) headers.authorization = `Bearer ${options.token}`;

  let response: Response;
  try {
    response = await fetch(buildUrl(path, options.query), {
      method: options.method ?? "GET",
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      // Store data is per-request; a cached copy would show stale prices.
      cache: "no-store",
    });
  } catch {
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
