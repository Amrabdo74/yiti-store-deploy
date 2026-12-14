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

/** تقرير قسائم التخفيض: what each coupon took off in the range. */
export type CouponReport = {
  from: string;
  to: string;
  rows: { name: string; code: string; orders: number; total: number }[];
  total: number;
};

export async function couponReport(range: Range): Promise<CouponReport> {
  const rows = await db.couponHistory.findMany({
    where: { date_added: { gte: range.from, lte: range.to } },
    select: { coupon_id: true, order_id: true, amount: true },
  });
  const coupons = await db.coupon.findMany({
    where: { coupon_id: { in: [...new Set(rows.map((row) => row.coupon_id))] } },
    select: { coupon_id: true, name: true, code: true },
  });
  const named = new Map(coupons.map((row) => [row.coupon_id, row]));

  const grouped = new Map<number, { orders: Set<number>; total: number }>();
  for (const row of rows) {
    const entry = grouped.get(row.coupon_id) ?? { orders: new Set<number>(), total: 0 };
    entry.orders.add(row.order_id);
    entry.total += money(row.amount);
    grouped.set(row.coupon_id, entry);
  }

  const list = [...grouped.entries()].map(([id, entry]) => ({
    name: named.get(id)?.name ?? `#${id}`,
    code: named.get(id)?.code ?? "—",
    orders: entry.orders.size,
    total: Math.round(entry.total * 1000) / 1000,
  }));

  return {
    from: range.from.toISOString(),
    to: range.to.toISOString(),
    rows: list.sort((a, b) => b.total - a.total),
    total: Math.round(list.reduce((sum, row) => sum + row.total, 0) * 1000) / 1000,
  };
}

/** تقرير بحث العملاء: what people searched for, and what it found. */
export type SearchReport = {
  from: string;
  to: string;
  rows: { keyword: string; products: number; visits: number }[];
  total: number;
};

export async function searchReport(range: Range): Promise<SearchReport> {
  const rows = await db.customerSearch.findMany({
    where: { date_added: { gte: range.from, lte: range.to } },
    select: { keyword: true, products: true },
    take: 5000,
  });
  const grouped = new Map<string, { products: number; visits: number }>();
  for (const row of rows) {
    const key = row.keyword.trim() || "—";
    const entry = grouped.get(key) ?? { products: row.products, visits: 0 };
    entry.visits += 1;
    entry.products = row.products;
    grouped.set(key, entry);
  }
  const list = [...grouped.entries()]
    .map(([keyword, entry]) => ({ keyword, products: entry.products, visits: entry.visits }))
    .sort((a, b) => b.visits - a.visits);
  return {
    from: range.from.toISOString(),
    to: range.to.toISOString(),
    rows: list,
    total: rows.length,
  };
}

/** تقرير التسويق: clicks per campaign and what the campaigns brought in. */
export type MarketingReport = {
  from: string;
  to: string;
  rows: { name: string; code: string; clicks: number; orders: number; total: number }[];
  total: number;
};

export async function marketingReport(range: Range): Promise<MarketingReport> {
  const campaigns = await db.marketing.findMany({ select: { marketing_id: true, name: true, code: true, clicks: true } });
  const orders = await db.order.findMany({
    where: { date_added: { gte: range.from, lte: range.to }, marketing_id: { gt: 0 } },
    select: { marketing_id: true, total: true },
  });
  const grouped = new Map<number, { orders: number; total: number }>();
  for (const order of orders) {
    const entry = grouped.get(order.marketing_id) ?? { orders: 0, total: 0 };
    entry.orders += 1;
    entry.total += money(order.total);
    grouped.set(order.marketing_id, entry);
  }
  const list = campaigns
    .map((campaign) => {
      const entry = grouped.get(campaign.marketing_id) ?? { orders: 0, total: 0 };
      return {
        name: campaign.name,
        code: campaign.code,
        clicks: campaign.clicks,
        orders: entry.orders,
        total: Math.round(entry.total * 1000) / 1000,
      };
    })
    .sort((a, b) => b.orders - a.orders);
  return {
    from: range.from.toISOString(),
    to: range.to.toISOString(),
    rows: list,
    total: list.reduce((sum, row) => sum + row.orders, 0),
  };
}
