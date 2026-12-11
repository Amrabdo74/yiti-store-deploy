/**
 * Failure logging.
 *
 * Errors from the database can carry row values (a failed insert shows the
 * parameters it tried), and this store holds real customer and order data. So
 * only a short, value-free description is written to the log: the error name,
 * its message trimmed to a safe length, and where it happened. Never the
 * error object itself.
 */
export function logFailure(label: string, error: unknown): void {
  const name = error instanceof Error ? error.name : "Error";
  const message =
    error instanceof Error ? error.message.replace(/\s+/g, " ").slice(0, 200) : "unknown failure";

  console.error(`[${label}] ${name}: ${message}`);
}
