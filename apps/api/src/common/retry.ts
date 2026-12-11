/**
 * Retry a read that failed for a reason that fixes itself.
 *
 * Under a burst of parallel requests the pool runs out of connections and
 * Prisma gives up with P2024, or a connection drops mid-query (P1017). Those
 * requests succeed a moment later, so a couple of short retries turn a visible
 * 502 into a slightly slower page. A real error — a bad query, a missing table,
 * a value the database rejects — is re-thrown straight away.
 */
const TRANSIENT_CODES = new Set(["P2024", "P2028", "P1017", "P1001", "P1002", "P1008", "P1011"]);

const TRANSIENT_MESSAGE =
  /timed out fetching a new connection|connection pool|closed the connection|can't reach database|too many connections|server has gone away/i;

function isTransient(error: unknown): boolean {
  const code = (error as { code?: unknown } | null)?.code;
  if (typeof code === "string" && TRANSIENT_CODES.has(code)) return true;
  const message = error instanceof Error ? error.message : "";
  return TRANSIENT_MESSAGE.test(message);
}

export async function withRetry<T>(run: () => Promise<T>, attempts = 3, delayMs = 150): Promise<T> {
  let lastError: unknown;

  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      return await run();
    } catch (error) {
      lastError = error;
      if (!isTransient(error) || attempt === attempts) throw error;
      await new Promise((resolve) => setTimeout(resolve, delayMs * attempt));
    }
  }

  throw lastError;
}
