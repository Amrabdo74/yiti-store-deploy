/**
 * Failure logging.
 *
 * Errors from the database can carry row values (a failed insert shows the
 * parameters it tried), and this store holds real customer and order data. So
 * only a short, value-free description is written to the log: the error name,
 * its message trimmed to a safe length, the code of what actually failed, and
 * where it happened. Never the error object itself.
 */

/**
 * The reason under a wrapped error. A failed fetch says only "fetch failed";
 * the code that explains it (ENOTFOUND, ECONNREFUSED, CERT_HAS_EXPIRED…) sits
 * on `cause`, and it is the difference between a wrong address and a blocked
 * one.
 */
function causeOf(error: unknown): string | undefined {
  const cause = (error as { cause?: unknown } | null)?.cause;
  if (cause === undefined || cause === null) return undefined;

  const code = (cause as { code?: unknown }).code;
  if (typeof code === "string" && code !== "") return code;

  const message = (cause as { message?: unknown }).message;
  if (typeof message === "string" && message !== "") return message.replace(/\s+/g, " ").slice(0, 80);

  return undefined;
}

export function logFailure(label: string, error: unknown): void {
  const name = error instanceof Error ? error.name : "Error";
  const message =
    error instanceof Error ? error.message.replace(/\s+/g, " ").slice(0, 200) : "unknown failure";
  const cause = causeOf(error);

  console.error(`[${label}] ${name}${cause ? ` (${cause})` : ""}: ${message}`);
}
