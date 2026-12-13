/**
 * Failure logging.
 *
 * Errors from the database can carry row values (a failed insert shows the
 * parameters it tried), and this store holds real customer and order data. So
 * only a short, value-free description is written to the log: the error name,
 * its Prisma code when it has one, its message trimmed to a safe length, and
 * where it happened. Never the error object itself.
 */

/** Prisma's connection and start-up codes: P1000-P1017. */
const CONNECTION_CODE_RE = /^P10\d{2}$/;

function codeOf(error: unknown): string | undefined {
  const code = (error as { code?: unknown } | null)?.code;
  return typeof code === "string" && /^P\d{4}$/.test(code) ? code : undefined;
}

/**
 * A connection failure says which host and database user were tried and
 * nothing about a row, so its whole message is safe and worth keeping: it is
 * what tells an operator whether the credentials, the host or the grant is
 * wrong. Anything else stays short, because a query error can quote the values
 * it tried to write.
 */
function isConnectionFailure(error: unknown): boolean {
  const name = error instanceof Error ? error.name : "";
  if (name === "PrismaClientInitializationError") return true;

  const code = codeOf(error);
  return code !== undefined && CONNECTION_CODE_RE.test(code);
}

const MESSAGE_LIMIT = 200;
const CONNECTION_MESSAGE_LIMIT = 600;

import { appendFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { UPLOAD_DIR } from "../admin/product-images";

/**
 * Where the error report reads from.
 *
 * The same value-free line that goes to the console is appended here, so the
 * dashboard's own «تقرير الأخطاء» screen shows what happened without anyone
 * needing the server's console. A failed write never breaks the request that
 * was being logged.
 */
export const ERROR_LOG_FILE = (process.env.ERROR_LOG_FILE ?? join(dirname(UPLOAD_DIR), "logs", "error.log")).replace(/\/+$/, "");

function appendLine(line: string): void {
  try {
    appendFileSync(ERROR_LOG_FILE, line + "\n", { encoding: "utf8", flag: "a" });
  } catch {
    // A log that cannot be written is not worth failing a request over.
  }
}

export function logFailure(label: string, error: unknown): void {
  const name = error instanceof Error ? error.name : "Error";
  const limit = isConnectionFailure(error) ? CONNECTION_MESSAGE_LIMIT : MESSAGE_LIMIT;
  const raw = error instanceof Error ? error.message : "unknown failure";
  const code = codeOf(error);

  const line = `[${label}] ${name}${code ? ` ${code}` : ""}: ${pickLine(raw, limit)}`;
  console.error(line);
  appendLine(`${new Date().toISOString()} ${line}`);
}

/**
 * The line worth keeping out of an error message.
 *
 * Prisma validation errors echo the whole data object, and a log that cuts the
 * message at a fixed length loses the one line that names the problem
 * ("Argument `comment` is missing.") because the echo comes first. So that line
 * is what gets logged.
 */
const DIAGNOSTIC_RE = /^(Argument|Unknown argument|Invalid value|Missing required|Expected)/;

function pickLine(message: string, limit: number): string {
  const lines = message
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith("Invalid `"));
  const diagnostic = lines.find((line) => DIAGNOSTIC_RE.test(line));
  const chosen = diagnostic ?? lines[0] ?? "unknown failure";
  return chosen.replace(/\s+/g, " ").slice(0, limit);
}
