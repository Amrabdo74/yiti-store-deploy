import { db } from "../common/db";

/**
 * The admin's reports, read only.
 *
 * A report is a question about the orders already in the database, so nothing
 * here writes, and every figure is counted from the rows rather than kept
 * somewhere else and trusted. Orders with status 0 are the ones the old store
 * left without a status at all (61% of its history), so they are counted only
 * when the caller asks for them: a sales figure that included them would be a
 * figure for orders nobody confirmed.
 */

export type Range = { from: Date; to: Date };

export type SalesReport = {
  from: string;
  to: string;
  orderCount: number;
  total: number;
  topProducts: { productId: number; name: string; quantity: number; total: number }[];
};

const CONFIRMED = { order_status_id: { gt: 0 } } as const;
const ANY_STATUS = {} as const;

/** Whether to count the orders the old store left with no status at all. */
function statusFilter(includeUnconfirmed: boolean) {
  return includeUnconfirmed ? ANY_STATUS : CONFIRMED;
}

function money(value: unknown): number {
  const number = Number(value ?? 0);
  return Number.isFinite(number) ? Math.round(number * 1000) / 1000 : 0;
}

/** Orders placed in the range, what they came to, and what sold most in them. */
export async function salesReport(range: Range, includeUnconfirmed = false): Promise<SalesReport> {
  const where = { date_added: { gte: range.from, lte: range.to }, ...statusFilter(includeUnconfirmed) };

  const [count, sum, top] = await Promise.all([
    db.order.count({ where }),
    db.order.aggregate({ where, _sum: { total: true } }),
    db.orderProduct.groupBy({
      by: ["product_id", "name"],
      where: { order: where },
      _sum: { quantity: true, total: true },
      orderBy: { _sum: { quantity: "desc" } },
      take: 10,
    }),
  ]);

  return {
    from: range.from.toISOString(),
    to: range.to.toISOString(),
    orderCount: count,
    total: money(sum._sum.total),
    topProducts: top.map((row) => ({
      productId: row.product_id,
      name: row.name,
      quantity: Number(row._sum.quantity ?? 0),
      total: money(row._sum.total),
    })),
  };
}

export type ProductsReport = {
  topViewed: { productId: number; name: string; viewed: number }[];
  topSold: { productId: number; name: string; quantity: number; total: number }[];
};

/** What people look at most, and what they actually buy most. */
export async function productsReport(): Promise<ProductsReport> {
  const [viewed, sold] = await Promise.all([
    db.product.findMany({
      where: { status: true },
      orderBy: { viewed: "desc" },
      take: 10,
      select: {
        product_id: true,
        viewed: true,
        productDescriptions: { select: { name: true }, take: 1 },
      },
    }),
    db.orderProduct.groupBy({
      by: ["product_id", "name"],
      _sum: { quantity: true, total: true },
      orderBy: { _sum: { quantity: "desc" } },
      take: 10,
    }),
  ]);

  return {
    topViewed: viewed.map((row) => ({
      productId: row.product_id,
      name: row.productDescriptions[0]?.name ?? "",
      viewed: row.viewed,
    })),
    topSold: sold.map((row) => ({
      productId: row.product_id,
      name: row.name,
      quantity: Number(row._sum.quantity ?? 0),
      total: money(row._sum.total),
    })),
  };
}

export type CustomersReport = {
  rows: { customerId: number; name: string; email: string; orderCount: number; total: number }[];
};

/** The customers who ordered the most, by what they spent. */
export async function customersReport(includeUnconfirmed = false): Promise<CustomersReport> {
  const grouped = await db.order.groupBy({
    by: ["customer_id"],
    where: statusFilter(includeUnconfirmed),
    _count: { _all: true },
    _sum: { total: true },
    orderBy: { _sum: { total: "desc" } },
    take: 20,
  });

  const ids = grouped.map((row) => row.customer_id).filter((id) => id > 0);
  const customers = ids.length
    ? await db.customer.findMany({
        where: { customer_id: { in: ids } },
        select: { customer_id: true, firstname: true, lastname: true, email: true },
      })
    : [];
  const byId = new Map(customers.map((row) => [row.customer_id, row]));

  return {
    rows: grouped
      .filter((row) => row.customer_id > 0)
      .map((row) => {
        const customer = byId.get(row.customer_id);
        return {
          customerId: row.customer_id,
          name: customer ? `${customer.firstname} ${customer.lastname}`.trim() : `#${row.customer_id}`,
          email: customer?.email ?? "",
          orderCount: row._count._all,
          total: money(row._sum.total),
        };
      }),
  };
}
