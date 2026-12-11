/**
 * Write switches.
 *
 * The database holds the live store's real customers and orders. Reads are
 * safe; writes are off unless the environment turns them on explicitly, so a
 * preview deployment can never create a customer or an order by accident.
 */
export function dbWritesEnabled(): boolean {
  return process.env.ENABLE_DB_WRITES === "true";
}
