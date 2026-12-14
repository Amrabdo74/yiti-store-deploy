import { db } from "../common/db";
import { apiError } from "../common/errors";

/**
 * Coupons, the way the old store keeps them.
 *
 * A coupon row is small but its dates are the store's own trap: OpenCart writes
 * "no date" as 0000-00-00, which Prisma cannot turn into a Date (P2020), so the
 * rows are read with the dates cast to text and written as real dates or as the
 * zero value. Usage is counted from oc_coupon_history, which is what the
 * storefront's own limit check reads.
 */
export type CouponRow = {
  id: number;
  name: string;
  code: string;
  type: "P" | "F";
  discount: number;
  total: number;
  shipping: boolean;
  logged: boolean;
  status: boolean;
  dateStart: string | null;
  dateEnd: string | null;
  usesTotal: number;
  usedCount: number;
  /** The seller's store that owns the coupon, as the old admin shows it; empty for the store's own. */
  storeName: string;
};

export type CouponInput = {
  name: string;
  code: string;
  type: "P" | "F";
  discount: number;
  total: number;
  shipping: boolean;
  logged: boolean;
  status: boolean;
  dateStart: string | null;
  dateEnd: string | null;
  usesTotal: number;
  usesCustomer: string;
};

const ZERO_DATE = "0000-00-00";

function cleanDate(value: string | null): string {
  const text = String(value ?? "").trim();
  if (text === "") return ZERO_DATE;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) throw apiError(400, "invalid_date", "التاريخ لازم يكون بصيغة YYYY-MM-DD.");
  return text;
}

export async function couponRows(): Promise<CouponRow[]> {
  const rows = await db.$queryRaw<
    {
      coupon_id: number;
      name: string;
      code: string;
      type: string;
      discount: string;
      total: string;
      shipping: number;
      logged: number;
      status: number;
      date_start: string | null;
      date_end: string | null;
      uses_total: number;
      uses_customer: string | null;
      used: bigint | number;
    }[]
  >`SELECT c.coupon_id, c.name, c.code, c.type, c.discount, c.total, c.shipping, c.logged, c.status,
           CAST(c.date_start AS CHAR) AS date_start, CAST(c.date_end AS CHAR) AS date_end, c.uses_total,
           c.uses_customer,
           (SELECT COUNT(*) FROM oc_coupon_history h WHERE h.coupon_id = c.coupon_id) AS used
      FROM oc_coupon c
      ORDER BY c.coupon_id DESC`;

  // The old list carries a "Store Name" column from the multi-vendor tables. A
  // missing or empty table means no seller store owns a coupon, not an error.
  const storeByCoupon = new Map<number, string>();
  try {
    const links = await db.$queryRaw<{ coupon_id: number; store_name: string | null }[]>`
      SELECT vc.coupon_id, d.name AS store_name
      FROM oc_purpletree_vendor_coupons vc
      LEFT JOIN oc_ka_vendor_description d ON d.customer_id = vc.seller_id
    `;
    for (const link of links) {
      if (link.store_name && !storeByCoupon.has(link.coupon_id)) storeByCoupon.set(link.coupon_id, link.store_name);
    }
  } catch {
    // The table is absent on a store without the multi-vendor module.
  }

  return rows.map((row) => ({
    id: row.coupon_id,
    name: row.name,
    code: row.code,
    type: row.type === "F" ? "F" : "P",
    discount: Number(row.discount),
    total: Number(row.total),
    shipping: Number(row.shipping) === 1,
    logged: Number(row.logged) === 1,
    status: Number(row.status) === 1,
    dateStart: row.date_start && !row.date_start.startsWith("0000") ? row.date_start.slice(0, 10) : null,
    dateEnd: row.date_end && !row.date_end.startsWith("0000") ? row.date_end.slice(0, 10) : null,
    usesTotal: Number(row.uses_total),
    usesCustomer: row.uses_customer ?? "",
    usedCount: Number(row.used),
    storeName: storeByCoupon.get(row.coupon_id) ?? "",
  }));
}

function clean(input: CouponInput) {
  const name = String(input.name ?? "").trim();
  const code = String(input.code ?? "").trim().toUpperCase();
  if (name === "") throw apiError(400, "invalid_name", "اسم الكوبون مطلوب.");
  if (code === "" || code.length > 20) throw apiError(400, "invalid_code", "كود الكوبون مطلوب (٢٠ حرف كحد أقصى).");
  if (!/^[A-Z0-9_-]+$/.test(code)) throw apiError(400, "invalid_code", "الكود بيقبل حروف إنجليزية وأرقام وشرطة بس.");

  const type = input.type === "F" ? "F" : "P";
  const discount = Number(input.discount);
  if (!Number.isFinite(discount) || discount <= 0) throw apiError(400, "invalid_discount", "قيمة الخصم لازم تكون أكبر من صفر.");
  if (type === "P" && discount > 100) throw apiError(400, "invalid_discount", "الخصم بالنسبة لازم يكون ١٠٠ أو أقل.");

  const total = Number(input.total);
  if (!Number.isFinite(total) || total < 0) throw apiError(400, "invalid_total", "أقل مبلغ للطلب غير صحيح.");

  const usesTotal = Number(input.usesTotal);
  if (!Number.isInteger(usesTotal) || usesTotal < 0) throw apiError(400, "invalid_uses", "عدد الاستخدامات غير صحيح.");

  const usesCustomer = String(input.usesCustomer ?? "").trim();
  if (usesCustomer !== "" && !/^\d{1,11}$/.test(usesCustomer)) {
    throw apiError(400, "invalid_uses_customer", "عدد مرات الاستخدام للعميل لازم يكون رقمًا.");
  }
  const dateStart = cleanDate(input.dateStart);
  const dateEnd = cleanDate(input.dateEnd);
  if (dateStart !== ZERO_DATE && dateEnd !== ZERO_DATE && dateEnd < dateStart) {
    throw apiError(400, "invalid_date", "تاريخ النهاية قبل البداية.");
  }

  return {
    name,
    code,
    type,
    discount: discount.toFixed(4),
    total: total.toFixed(4),
    shipping: input.shipping ? 1 : 0,
    logged: input.logged ? 1 : 0,
    status: input.status ? 1 : 0,
    dateStart,
    dateEnd,
    usesCustomer,
    usesTotal,
  };
}

async function assertCodeFree(code: string, self?: number): Promise<void> {
  const rows = await db.$queryRaw<{ coupon_id: number }[]>`SELECT coupon_id FROM oc_coupon WHERE code = ${code} LIMIT 1`;
  const found = rows[0];
  if (found && found.coupon_id !== self) throw apiError(409, "duplicate_code", "الكود ده مستخدم في كوبون تاني.");
}

export async function createCoupon(input: CouponInput): Promise<number> {
  const value = clean(input);
  await assertCodeFree(value.code);
  await db.$executeRaw`
    INSERT INTO oc_coupon (name, code, type, discount, logged, shipping, total, exclude_product,
                           date_start, date_end, uses_total, uses_customer, status, is_abandoned, date_added)
    VALUES (${value.name}, ${value.code}, ${value.type}, ${value.discount}, ${value.logged}, ${value.shipping},
            ${value.total}, '', ${value.dateStart}, ${value.dateEnd}, ${value.usesTotal}, '1', ${value.status}, '', NOW())`;
  // The id is read back by code: the insert itself does not hand it over.
  const rows = await db.$queryRaw<{ coupon_id: number }[]>`SELECT coupon_id FROM oc_coupon WHERE code = ${value.code} LIMIT 1`;
  const id = rows[0]?.coupon_id ?? 0;
  if (id === 0) throw apiError(500, "create_failed", "اتعمل الكوبون بس مقدرناش نقرا رقمه.");
  return id;
}

export async function updateCoupon(id: number, input: CouponInput): Promise<void> {
  const existing = await db.$queryRaw<{ coupon_id: number }[]>`SELECT coupon_id FROM oc_coupon WHERE coupon_id = ${id} LIMIT 1`;
  if (!existing[0]) throw apiError(404, "not_found", "الكوبون مش موجود.");
  const value = clean(input);
  await assertCodeFree(value.code, id);
  await db.$executeRaw`
    UPDATE oc_coupon
       SET name = ${value.name}, code = ${value.code}, type = ${value.type}, discount = ${value.discount},
           logged = ${value.logged}, shipping = ${value.shipping}, total = ${value.total},
           date_start = ${value.dateStart}, date_end = ${value.dateEnd}, uses_total = ${value.usesTotal},
           uses_customer = ${value.usesCustomer}, status = ${value.status}
     WHERE coupon_id = ${id}`;
}

export async function deleteCoupon(id: number): Promise<void> {
  const existing = await db.$queryRaw<{ coupon_id: number }[]>`SELECT coupon_id FROM oc_coupon WHERE coupon_id = ${id} LIMIT 1`;
  if (!existing[0]) throw apiError(404, "not_found", "الكوبون مش موجود.");
  // Raw statements, in the order the foreign keys allow. A failure names the
  // database's own code so an operator can tell a permission problem from a
  // row that another table still points at.
  try {
    await db.$executeRaw`DELETE FROM oc_coupon_history WHERE coupon_id = ${id}`;
    await db.$executeRaw`DELETE FROM oc_coupon_product WHERE coupon_id = ${id}`;
    await db.$executeRaw`DELETE FROM oc_coupon_category WHERE coupon_id = ${id}`;
    await db.$executeRaw`DELETE FROM oc_coupon WHERE coupon_id = ${id}`;
  } catch (failure) {
    const code = (failure as { code?: string } | null)?.code ?? "unknown";
    throw apiError(409, "delete_failed", `مقدرناش نمسح الكوبون (${code}).`);
  }
}
