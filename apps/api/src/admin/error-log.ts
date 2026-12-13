import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { dirname } from "node:path";
import { ERROR_LOG_FILE } from "../common/log";

/**
 * The error report the old admin prints on «تقرير الأخطاء».
 *
 * It reads the same sanitized lines the API writes when something fails: a
 * short, value-free description, never a row of customer data. The newest lines
 * are what an operator needs, so the tail is what comes back.
 */
export type ErrorLogLine = { at: string; text: string };

export function readErrorLog(limit = 200): { lines: ErrorLogLine[]; path: string; missing: boolean } {
  if (!existsSync(ERROR_LOG_FILE)) {
    return { lines: [], path: ERROR_LOG_FILE, missing: true };
  }
  const text = readFileSync(ERROR_LOG_FILE, "utf8");
  const all = text.split("\n").filter((line) => line.trim() !== "");
  const tail = all.slice(Math.max(0, all.length - Math.min(1000, Math.max(20, limit))));
  const lines = tail.map((line) => {
    const match = /^(\d{4}-\d{2}-\d{2}T[0-9:.]+Z)\s+(.*)$/.exec(line);
    return match ? { at: match[1], text: match[2] } : { at: "", text: line };
  });
  return { lines: lines.reverse(), path: ERROR_LOG_FILE, missing: false };
}

/** Creates the folder the log lives in, so the first failure has somewhere to go. */
export function ensureErrorLogDir(): void {
  try {
    mkdirSync(dirname(ERROR_LOG_FILE), { recursive: true });
  } catch {
    // The folder is created on first write as well; nothing to do here.
  }
}
