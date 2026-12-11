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

export function logFailure(label: string, error: unknown): void {
  const name = error instanceof Error ? error.name : "Error";
  const limit = isConnectionFailure(error) ? CONNECTION_MESSAGE_LIMIT : MESSAGE_LIMIT;
  const message =
    error instanceof Error ? error.message.replace(/\s+/g, " ").slice(0, limit) : "unknown failure";
  const code = codeOf(error);

  console.error(`[${label}] ${name}${code ? ` ${code}` : ""}: ${message}`);
}
