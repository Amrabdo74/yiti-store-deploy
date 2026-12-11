/**
 * Coupon rules, the old store's own.
 *
 * A coupon carries a type (P = percentage, F = fixed amount off the order), an
 * optional free-shipping flag, a minimum order total, a validity window, a
 * total number of uses and a number of uses per customer, plus optional
 * product/category restrictions. Everything here is pure: the caller reads the
 * coupon and its history from the database and passes them in, so the same
 * rules run for the cart preview and for the order itself.
 */
export type CouponRules = {
  code: string;
  type: string;
  discount: number;
  freeShipping: boolean;
  /** Minimum order total in fils; 0 means none. */
  minimumFils: number;
  startsAt: Date | null;
  endsAt: Date | null;
  /** 0 means unlimited. */
  usesTotal: number;
  usesCustomer: number;
  status: boolean;
  loggedOnly: boolean;
  productIds: number[];
  categoryIds: number[];
};

export type CouponCart = {
  lines: { productId: number; categoryIds: number[]; totalFils: number }[];
  subtotalFils: number;
  shippingFils: number;
  customerId: number | null;
  usesSoFar: { total: number; byCustomer: number };
  now?: Date;
};

export type CouponResult =
  | { ok: true; discountFils: number; freeShipping: boolean; shippingFils: number }
  | { ok: false; reason: string };

/** The part of the cart a coupon applies to, honouring its restrictions. */
function eligibleSubtotalFils(coupon: CouponRules, cart: CouponCart): number {
  if (coupon.productIds.length === 0 && coupon.categoryIds.length === 0) {
    return cart.subtotalFils;
  }
  return cart.lines
    .filter(
      (line) =>
        coupon.productIds.includes(line.productId) ||
        line.categoryIds.some((id) => coupon.categoryIds.includes(id)),
    )
    .reduce((sum, line) => sum + line.totalFils, 0);
}

export function applyCoupon(coupon: CouponRules, cart: CouponCart): CouponResult {
  const now = cart.now ?? new Date();

  if (!coupon.status) return { ok: false, reason: "الكوبون مش مفعّل." };
  if (coupon.loggedOnly && cart.customerId === null) {
    return { ok: false, reason: "الكوبون ده للحسابات المسجلة بس." };
  }
  if (coupon.startsAt && now < coupon.startsAt) return { ok: false, reason: "الكوبون لسه ما بدأش." };
  if (coupon.endsAt && now > coupon.endsAt) return { ok: false, reason: "الكوبون انتهت مدته." };
  if (coupon.usesTotal > 0 && cart.usesSoFar.total >= coupon.usesTotal) {
    return { ok: false, reason: "الكوبون وصل لحد الاستخدامات." };
  }
  if (coupon.usesCustomer > 0 && cart.customerId !== null && cart.usesSoFar.byCustomer >= coupon.usesCustomer) {
    return { ok: false, reason: "الكوبون مستخدم قبل كده على الحساب ده." };
  }
  if (coupon.minimumFils > 0 && cart.subtotalFils < coupon.minimumFils) {
    return { ok: false, reason: "قيمة الطلب أقل من الحد الأدنى للكوبون." };
  }

  const eligibleFils = eligibleSubtotalFils(coupon, cart);
  if (eligibleFils <= 0) {
    return { ok: false, reason: "مفيش منتجات في السلة الكوبون ينطبق عليها." };
  }

  // The old store computes the discount on the eligible amount and never lets it
  // go past the subtotal or below zero.
  const rawFils =
    coupon.type === "P"
      ? Math.round((eligibleFils * coupon.discount) / 100)
      : Math.round(coupon.discount * 1000);
  const discountFils = Math.max(0, Math.min(rawFils, eligibleFils));

  return {
    ok: true,
    discountFils,
    freeShipping: coupon.freeShipping,
    shippingFils: coupon.freeShipping ? 0 : cart.shippingFils,
  };
}
