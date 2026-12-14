/**
 * The old MySQL data carries zero dates.
 *
 * `0000-00-00 00:00:00` is what OpenCart wrote for "never" — a plan that never ends, a
 * product with no availability date, a coupon with no window. Prisma cannot parse a zero
 * date into a DateTime, so reading one throws and the screen shows «تعذّر قراءة» for that
 * one row while every other row would have been fine. It is the kind of failure that only
 * appears on the seller a client happens to open.
 *
 * Two ways to stay in front of it:
 *
 * 1. `oldDateSql(column)` — use in a `$queryRaw` select instead of the bare column. It maps
 *    the zero to NULL and formats the rest as an ISO-ish string, so the row always comes
 *    back. Only ever pass a column name this repo wrote (never a request value).
 * 2. `oldDateIso(value)` — turns that string into an ISO string for the API response, or
 *    null when the old row meant "never".
 *
 * `tools/check-old-dates.mjs` lists every place that still selects a carried-over date
 * column straight through Prisma; that list is the work queue.
 */

/** A zero date becomes NULL, anything else comes back as `YYYY-MM-DDTHH:mm:ss`. */
export function oldDateSql(column: string): string {
  if (!/^[a-z_][a-z0-9_]*$/.test(column)) throw new Error(`oldDateSql: bad column ${column}`);
  return `CASE WHEN \`${column}\` = '0000-00-00 00:00:00' OR \`${column}\` IS NULL THEN NULL ELSE DATE_FORMAT(\`${column}\`, '%Y-%m-%dT%H:%i:%s') END`;
}

/** The string from `oldDateSql` as an ISO timestamp, or null when the old row meant "never". */
export function oldDateIso(value: string | null | undefined): string | null {
  if (!value) return null;
  const normalised = value.includes("T") ? value : value.replace(" ", "T");
  return `${normalised}Z`.replace(/Z+$/, "Z");
}

/**
 * The write side of the same class: never hand Prisma an invalid Date.
 *
 * `new Date("")`, `new Date("0000-00-00")` and a value read back from a zero-date column all
 * produce an invalid Date, and writing one is a P2020 that fails the whole save. A value that
 * cannot be parsed is treated as absent — the column keeps its default or stays null.
 */
export function dateOrNull(value: string | Date | null | undefined): Date | null {
  if (!value) return null;
  const parsed = value instanceof Date ? value : new Date(value);
  return Number.isFinite(parsed.getTime()) ? parsed : null;
}

/** As `dateOrNull`, with a fallback for a column that cannot be null. */
export function dateOr(value: string | Date | null | undefined, fallback: Date): Date {
  return dateOrNull(value) ?? fallback;
}

/** A date-only column (no time part) through the same lens. */
export function oldDateDay(value: string | null | undefined): string | null {
  const iso = oldDateIso(value);
  return iso ? iso.slice(0, 10) : null;
}
