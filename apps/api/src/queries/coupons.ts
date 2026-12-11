import { db } from "../common/db";
import type { CouponRules } from "../orders/coupon";

/** A coupon row with the store's own restrictions, ready for the rules. */
export type CouponRecord = CouponRules & { id: number };

/**
 * OpenCart stores "no date" as 0000-00-00, which no Date can hold: Prisma
 * throws P2020 on it. The coupon row is therefore read with the dates cast to
 * text, and a zero date becomes null here.
 */
function optionalDate(value: string | null): Date | null {
  if (!value) return null;
  if (value.startsWith("0000")) return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export async function findCouponByCode(code: string): Promise<CouponRecord | null> {
  const rows = await db.$queryRaw<
    {
      coupon_id: number;
      code: string;
      type: string;
      discount: string;
      shipping: number;
      total: string;
      date_start: string | null;
      date_end: string | null;
      uses_total: number;
      uses_customer: string;
      status: number;
      logged: number;
    }[]
  >`SELECT coupon_id, code, type, discount, shipping, total,
           CAST(date_start AS CHAR) AS date_start, CAST(date_end AS CHAR) AS date_end,
           uses_total, uses_customer, status, logged
      FROM oc_coupon WHERE code = ${code.trim()} LIMIT 1`;
  const row = rows[0];
  if (!row) return null;

  const [products, categories] = await Promise.all([
    db.couponProduct.findMany({ where: { coupon_id: row.coupon_id }, select: { product_id: true } }),
    db.couponCategory.findMany({ where: { coupon_id: row.coupon_id }, select: { category_id: true } }),
  ]);

  return {
    id: row.coupon_id,
    code: row.code,
    type: row.type,
    discount: Number(row.discount),
    freeShipping: Boolean(row.shipping),
    minimumFils: Math.round(Number(row.total) * 1000),
    startsAt: optionalDate(row.date_start),
    endsAt: optionalDate(row.date_end),
    usesTotal: row.uses_total,
    usesCustomer: Number(row.uses_customer) || 0,
    status: Boolean(row.status),
    loggedOnly: Boolean(row.logged),
    productIds: products.map((entry) => entry.product_id),
    categoryIds: categories.map((entry) => entry.category_id),
  };
}

/** How often this coupon has been used overall, and by this customer. */
export async function couponUses(
  couponId: number,
  customerId: number | null,
): Promise<{ total: number; byCustomer: number }> {
  const [total, byCustomer] = await Promise.all([
    db.couponHistory.count({ where: { coupon_id: couponId } }),
    customerId === null
      ? Promise.resolve(0)
      : db.couponHistory.count({ where: { coupon_id: couponId, customer_id: customerId } }),
  ]);
  return { total, byCustomer };
}

/** The categories each product sits in, for a coupon's category restrictions. */
export async function productCategoryMap(productIds: number[]): Promise<Map<number, number[]>> {
  if (productIds.length === 0) return new Map();
  const rows = await db.productToCategory.findMany({
    where: { product_id: { in: productIds } },
    select: { product_id: true, category_id: true },
  });
  const map = new Map<number, number[]>();
  for (const row of rows) {
    const list = map.get(row.product_id) ?? [];
    list.push(row.category_id);
    map.set(row.product_id, list);
  }
  return map;
}

/** Records a coupon use against the order, the way the old checkout does. */
export async function recordCouponUse(input: {
  couponId: number;
  orderId: number;
  customerId: number;
  amount: number;
}): Promise<void> {
  await db.couponHistory.create({
    data: {
      coupon_id: input.couponId,
      order_id: input.orderId,
      customer_id: input.customerId,
      amount: input.amount,
      date_added: new Date(),
    },
  });
}
