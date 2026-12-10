import type { Prisma } from "@prisma/client";

type DecimalLike = Prisma.Decimal | number | string | null | undefined;

/**
 * Prisma returns DECIMAL columns as Decimal objects, which do not survive the
 * server/client component boundary. The query layer converts them to numbers
 * once, at the edge.
 *
 * Store money is OMR with 3 decimals. Numbers are fine for display; when cart
 * and order totals are built, do the arithmetic in integer fils instead.
 */
export function toNumber(value: DecimalLike): number {
  if (value === null || value === undefined) return 0;
  if (typeof value === "number") return value;
  if (typeof value === "string") return Number(value);
  return value.toNumber();
}
