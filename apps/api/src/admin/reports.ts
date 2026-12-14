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

/** تقرير الضريبة / تقرير الشحن: the totals the orders carry, grouped by their own title. */
export type GroupedTotalsReport = {
  kind: "tax" | "shipping";
  from: string;
  to: string;
  rows: { title: string; orders: number; total: number }[];
  orders: number;
  total: number;
};

export async function groupedTotalsReport(
  kind: "tax" | "shipping",
  range: Range,
  includeUnconfirmed = false,
): Promise<GroupedTotalsReport> {
  const rows = await db.orderTotal.findMany({
    where: {
      code: kind,
      order: { date_added: { gte: range.from, lte: range.to }, ...statusFilter(includeUnconfirmed) },
    },
    select: { title: true, value: true, order_id: true },
  });

  const grouped = new Map<string, { orders: Set<number>; total: number }>();
  for (const row of rows) {
    const key = row.title || "—";
    const entry = grouped.get(key) ?? { orders: new Set<number>(), total: 0 };
    entry.orders.add(row.order_id);
    entry.total += money(row.value);
    grouped.set(key, entry);
  }

  const list = [...grouped.entries()]
    .map(([title, entry]) => ({ title, orders: entry.orders.size, total: Math.round(entry.total * 1000) / 1000 }))
    .sort((a, b) => b.total - a.total);

  return {
    kind,
    from: range.from.toISOString(),
    to: range.to.toISOString(),
    rows: list,
    orders: new Set(rows.map((row) => row.order_id)).size,
    total: Math.round(list.reduce((sum, row) => sum + row.total, 0) * 1000) / 1000,
  };
}

/** تقرير إرجاع المنتجات: the returns asked for in the range. */
export type ReturnsReport = {
  from: string;
  to: string;
  rows: { returnId: number; orderId: number; dateAdded: string; quantity: number }[];
  total: number;
};

export async function returnsReport(range: Range): Promise<ReturnsReport> {
  const rows = await db.return.findMany({
    where: { date_added: { gte: range.from, lte: range.to } },
    orderBy: { date_added: "desc" },
    take: 500,
    select: { return_id: true, order_id: true, quantity: true, date_added: true },
  });
  return {
    from: range.from.toISOString(),
    to: range.to.toISOString(),
    rows: rows.map((row) => ({
      returnId: row.return_id,
      orderId: row.order_id,
      dateAdded: row.date_added.toISOString(),
      quantity: row.quantity,
    })),
    total: rows.length,
  };
}
