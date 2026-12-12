import { STORE_NAME } from "@yiti/shared";
import { db } from "../common/db";
import { cancelStatusId as cancelStatusIdFromSettings } from "../admin/settings";
import type { CatalogRow } from "../orders/pricing";
import { toNumber } from "./money";

/**
 * Order writes.
 *
 * Every function here runs only when ENABLE_DB_WRITES is on: it writes to the
 * same tables the live store uses. Prices are read here, never taken from the
 * browser.
 */

export async function getCatalogRows(
  ids: number[],
  params: { languageId: number },
): Promise<CatalogRow[]> {
  if (ids.length === 0) return [];

  const rows = await db.product.findMany({
    where: {
      product_id: { in: ids },
      status: true,
      productDescriptions: { some: { language_id: params.languageId } },
    },
    select: {
      product_id: true,
      model: true,
      price: true,
      quantity: true,
      productDescriptions: {
        where: { language_id: params.languageId },
        select: { name: true },
        take: 1,
      },
    },
  });

  return rows.map((row) => ({
    id: row.product_id,
    name: row.productDescriptions[0]?.name ?? "",
    model: row.model,
    price: toNumber(row.price),
    inStock: row.quantity > 0,
  }));
}

/**
 * Moves an order to a status and records the change, the way the old store
 * does: one row in oc_order_history per change, order.date_modified refreshed.
 * Status ids come from the store's own settings, never from a guess.
 */
/**
 * The store's "complete" statuses and invoice prefix, read from oc_setting.
 *
 * The old admin gives an order its invoice number the first time it reaches one
 * of those statuses, so the number is assigned here and never re-used.
 */
async function invoiceSettings(): Promise<{ completeStatuses: number[]; prefix: string }> {
  const rows = await db.setting.findMany({
    where: { code: { in: ["config", "config_complete_status", "config_invoice_prefix"] } },
    select: { key: true, value: true },
  });
  const values = new Map(rows.map((row) => [row.key, row.value]));
  const raw = values.get("config_complete_status") ?? "";
  const completeStatuses = [...raw.matchAll(/\d+/g)].map((match) => Number(match[0]));
  return { completeStatuses, prefix: values.get("config_invoice_prefix") ?? "" };
}

export async function setOrderStatus(
  orderId: number,
  orderStatusId: number,
  comment = "",
  notify = false,
): Promise<void> {
  const cancelStatusId = await cancelStatusIdFromSettings();
  if (cancelStatusId !== null && cancelStatusId === orderStatusId) {
    // Cancelling gives the quantities back; the order already took them at
    // creation, so a cancelled order must not keep stock reserved.
    await releaseOrderStock(orderId);
  }

  const now = new Date();

  // An order gets its invoice number the first time it reaches a "complete"
  // status, the way the old admin does it, and never a second time.
  const { completeStatuses, prefix } = await invoiceSettings();
  const needsInvoice = completeStatuses.includes(orderStatusId);
  const current = needsInvoice
    ? await db.order.findUnique({ where: { order_id: orderId }, select: { invoice_no: true } })
    : null;
  const invoice =
    current && current.invoice_no === 0
      ? {
          invoice_prefix: prefix,
          invoice_no:
            (await db.order.aggregate({ _max: { invoice_no: true } }))._max.invoice_no ?? 0,
        }
      : null;

  await db.$transaction([
    db.order.update({
      where: { order_id: orderId },
      data: {
        order_status_id: orderStatusId,
        date_modified: now,
        ...(invoice ? { invoice_prefix: invoice.invoice_prefix, invoice_no: invoice.invoice_no + 1 } : {}),
      },
    }),
    db.orderHistory.create({
      data: {
        order_id: orderId,
        order_status_id: orderStatusId,
        notify,
        comment,
        user_id: "",
        vendor_order_id: "",
        date_added: now,
      },
    }),
  ]);
}

/** Puts an order's quantities back when it is cancelled. */
export async function releaseOrderStock(orderId: number): Promise<void> {
  const lines = await db.orderProduct.findMany({
    where: { order_id: orderId },
    select: { product_id: true, quantity: true },
  });
  await db.$transaction(
    lines.map((line) =>
      db.product.updateMany({
        where: { product_id: line.product_id },
        data: { quantity: { increment: line.quantity } },
      }),
    ),
  );
}

/** The lines of an order, for the gateway receipt. */
export async function getOrderLines(
  orderId: number,
): Promise<{ name: string; quantity: number; unitAmountBaisa: number }[]> {
  const rows = await db.orderProduct.findMany({
    where: { order_id: orderId },
    select: { name: true, quantity: true, price: true },
  });
  return rows.map((row) => ({
    name: row.name,
    quantity: row.quantity,
    unitAmountBaisa: Math.round(toNumber(row.price) * 1000),
  }));
}

export async function getOrderForPayment(orderId: number): Promise<{
  id: number;
  total: number;
  statusId: number;
  /** 0 on a guest order: there is no account that could prove ownership. */
  customerId: number;
  customerName: string;
  email: string;
  currencyCode: string;
} | null> {
  const row = await db.order.findUnique({
    where: { order_id: orderId },
    select: {
      order_id: true,
      total: true,
      order_status_id: true,
      customer_id: true,
      firstname: true,
      lastname: true,
      email: true,
      currency_code: true,
    },
  });
  if (!row) return null;
  return {
    id: row.order_id,
    total: toNumber(row.total),
    statusId: row.order_status_id,
    customerId: row.customer_id,
    customerName: `${row.firstname} ${row.lastname}`.trim(),
    email: row.email,
    currencyCode: row.currency_code,
  };
}

/** A line could not be taken from stock; the caller turns this into a 409. */
export class OutOfStockError extends Error {
  constructor(readonly productId: number, readonly available: number) {
    super(`product ${productId} has ${available} left`);
    this.name = "OutOfStockError";
  }
}

export type NewOrder = {
  /** The payment method the shopper chose, as the admin reads it. */
  paymentMethod?: string;
  paymentCode?: string;
  customerId: number;
  customerGroupId: number;
  languageId: number;
  currencyCode: string;
  firstname: string;
  lastname: string;
  email: string;
  telephone: string;
  address: string;
  city: string;
  notes: string;
  company?: string;
  address2?: string;
  postcode?: string;
  countryId?: number;
  zoneId?: number;
  /** A gift certificate being spent on this order, with what it takes off. */
  voucher?: {
    voucherId: number;
    code: string;
    amountFils: number;
    fromName: string;
    fromEmail: string;
    toName: string;
    toEmail: string;
    themeId: number;
    message: string;
  };
  ip: string;
  userAgent: string;
  lines: {
    productId: number;
    name: string;
    model: string;
    quantity: number;
    priceFils: number;
    totalFils: number;
  }[];
  subtotalFils: number;
  /** Coupon discount in fils; 0 when no coupon was used. */
  discountFils: number;
  /** Flat shipping taken from the store's settings, in fils. */
  shippingFils: number;
  shippingTitle: string;
  shippingCode: string;
};

/**
 * Writes the order, its lines and its totals in one transaction.
 *
 * Many oc_order columns are NOT NULL with no default (they come from the old
 * checkout flow), so every one of them is filled here. Zone is left empty and
 * the order status is 0 ("no status yet") because those ids differ per
 * installation and are not guessed.
 */
/**
 * The status a brand new order starts in.
 *
 * The old store wrote 0 here from 2023 on, and 0 is not a row in
 * oc_order_status: 61% of its orders ended up with no status at all. A new order
 * now starts in "pending" (1) and gets its first history row, the way the old
 * admin's own orders did.
 */
const NEW_ORDER_STATUS_ID = 1;

export async function createOrder(order: NewOrder): Promise<number> {
  const [store, currency, country] = await Promise.all([
    db.store.findFirst({ select: { name: true, url: true } }),
    db.currency.findFirst({ where: { code: order.currencyCode }, select: { currency_id: true } }),
    // The country the shopper picked, or the store's own when the form did not say.
    order.countryId
      ? db.country.findFirst({ where: { country_id: order.countryId }, select: { country_id: true, name: true } })
      : db.country.findFirst({ where: { iso_code_2: "OM" }, select: { country_id: true, name: true } }),
  ]);

  if (!currency || !country) {
    throw new Error("store currency or country is missing from the database");
  }

  // oc_store is empty in this installation (the old store's is empty too), so
  // there is no row to read the name and url from: fall back to the store's own
  // name and the site url the app already runs on rather than writing blanks.
  const storeName = store?.name || STORE_NAME;
  const storeUrl = store?.url || (process.env.PUBLIC_SITE_URL ?? "").replace(/\/$/, "");

  // The region the shopper picked, when the form sent one.
  const zone = order.zoneId
    ? await db.zone.findFirst({
        where: { zone_id: order.zoneId },
        select: { zone_id: true, name: true },
      })
    : null;

  const now = new Date();
  // Prisma rejects `undefined` for a required column, so every value that can
  // come in empty from the form is written as a string here.
  const text = (value: string | undefined | null) => value ?? "";
  const common = {
    firstname: text(order.firstname),
    lastname: text(order.lastname),
    email: text(order.email),
    telephone: text(order.telephone),
    fax: "",
    company: text(order.company),
    address_1: text(order.address),
    address_2: text(order.address2),
    city: text(order.city),
    postcode: text(order.postcode),
    country: country.name,
    country_id: country.country_id,
    zone: zone?.name ?? "",
    zone_id: zone?.zone_id ?? 0,
    address_format: "",
    custom_field: "",
  };

  return db.$transaction(async (tx) => {
    // Stock is taken inside the transaction with a conditional update, so two
    // shoppers cannot both buy the last unit: the row only moves when it still
    // holds enough, and a failure rolls the whole order back.
    for (const line of order.lines) {
      const taken = await tx.product.updateMany({
        where: { product_id: line.productId, quantity: { gte: line.quantity } },
        data: { quantity: { decrement: line.quantity } },
      });
      if (taken.count !== 1) {
        const left = await tx.product.findUnique({
          where: { product_id: line.productId },
          select: { quantity: true },
        });
        throw new OutOfStockError(line.productId, left?.quantity ?? 0);
      }
    }

    const created = await tx.order.create({
      data: {
        invoice_prefix: "",
        store_id: 0,
        store_name: storeName,
        store_url: storeUrl,
        customer_id: order.customerId,
        customer_group_id: order.customerGroupId,
        // oc_order has no plain address columns: only the payment_ and shipping_
        // copies exist, so the shared address object is mapped field by field
        // rather than spread (a spread sends arguments the model does not have).
        firstname: common.firstname,
        lastname: common.lastname,
        email: common.email,
        telephone: common.telephone,
        fax: common.fax,
        custom_field: common.custom_field,
        payment_firstname: common.firstname,
        payment_lastname: common.lastname,
        payment_company: common.company,
        payment_address_1: common.address_1,
        payment_address_2: common.address_2,
        payment_city: common.city,
        payment_postcode: common.postcode,
        payment_country: common.country,
        payment_country_id: common.country_id,
        payment_zone: common.zone,
        payment_zone_id: common.zone_id,
        payment_address_format: common.address_format,
        payment_custom_field: common.custom_field,
        payment_method: order.paymentMethod ?? "",
        payment_code: order.paymentCode ?? "",
        shipping_firstname: common.firstname,
        shipping_lastname: common.lastname,
        shipping_company: common.company,
        shipping_address_1: common.address_1,
        shipping_address_2: common.address_2,
        shipping_city: common.city,
        shipping_postcode: common.postcode,
        shipping_country: common.country,
        shipping_country_id: common.country_id,
        shipping_zone: common.zone,
        shipping_zone_id: common.zone_id,
        shipping_address_format: common.address_format,
        shipping_custom_field: common.custom_field,
        shipping_method: order.shippingTitle,
        shipping_code: order.shippingCode,
        comment: text(order.notes),
        total:
          (order.subtotalFils - order.discountFils - (order.voucher?.amountFils ?? 0) + order.shippingFils) /
          1000,
        affiliate_id: 0,
        commission: 0,
        marketing_id: 0,
        tracking: "",
        language_id: order.languageId,
        currency_id: currency.currency_id,
        currency_code: order.currencyCode,
        ip: order.ip,
        forwarded_ip: "",
        user_agent: order.userAgent,
        accept_language: "",
        order_status_id: NEW_ORDER_STATUS_ID,
        date_added: now,
        date_modified: now,
      },
      select: { order_id: true },
    });

    await tx.orderHistory.create({
      data: {
        order_id: created.order_id,
        order_status_id: NEW_ORDER_STATUS_ID,
        notify: false,
        comment: "",
        user_id: "",
        vendor_order_id: "",
        date_added: now,
      },
    });

    await tx.orderProduct.createMany({
      data: order.lines.map((line) => ({
        order_id: created.order_id,
        product_id: line.productId,
        name: line.name,
        model: line.model,
        quantity: line.quantity,
        price: line.priceFils / 1000,
        total: line.totalFils / 1000,
        tax: 0,
        reward: 0,
        cost: "",
        vendor_id: "",
      })),
    });

    await tx.orderTotal.createMany({
      data: [
        {
          order_id: created.order_id,
          code: "sub_total",
          title: "الإجمالي الفرعي",
          value: order.subtotalFils / 1000,
          sort_order: 1,
        },
        ...(order.discountFils > 0
          ? [
              {
                order_id: created.order_id,
                code: "coupon",
                title: "الخصم",
                value: -order.discountFils / 1000,
                sort_order: 2,
              },
            ]
          : []),
        ...(order.voucher && order.voucher.amountFils > 0
          ? [
              {
                order_id: created.order_id,
                code: "voucher",
                title: `القسيمة (${order.voucher.code})`,
                value: -order.voucher.amountFils / 1000,
                sort_order: 4,
              },
            ]
          : []),
        ...(order.shippingFils > 0
          ? [
              {
                order_id: created.order_id,
                code: "shipping",
                title: order.shippingTitle,
                value: order.shippingFils / 1000,
                sort_order: 3,
              },
            ]
          : []),
        {
          order_id: created.order_id,
          code: "total",
          title: "الإجمالي",
          value:
            (order.subtotalFils - order.discountFils - (order.voucher?.amountFils ?? 0) + order.shippingFils) /
            1000,
          sort_order: 9,
        },
      ],
    });

    // The certificate is spent in the same transaction: the order it paid for and
    // the row that marks it used either both exist or neither does.
    if (order.voucher && order.voucher.amountFils > 0) {
      await tx.orderVoucher.create({
        data: {
          order_id: created.order_id,
          voucher_id: order.voucher.voucherId,
          description: `القسيمة ${order.voucher.code}`,
          code: order.voucher.code,
          from_name: order.voucher.fromName,
          from_email: order.voucher.fromEmail,
          to_name: order.voucher.toName,
          to_email: order.voucher.toEmail,
          voucher_theme_id: order.voucher.themeId,
          message: order.voucher.message,
          amount: order.voucher.amountFils / 1000,
        },
      });
      await tx.voucherHistory.create({
        data: {
          voucher_id: order.voucher.voucherId,
          order_id: created.order_id,
          amount: order.voucher.amountFils / 1000,
          date_added: now,
        },
      });
    }

    return created.order_id;
  });
}

/** Deletes an order and the rows that belong to it, and nothing else. */
export async function deleteOrder(orderId: number): Promise<boolean> {
  const exists = await db.order.findUnique({ where: { order_id: orderId }, select: { order_id: true } });
  if (!exists) return false;
  await db.$transaction([
    db.orderHistory.deleteMany({ where: { order_id: orderId } }),
    db.orderTotal.deleteMany({ where: { order_id: orderId } }),
    db.orderProduct.deleteMany({ where: { order_id: orderId } }),
    db.order.delete({ where: { order_id: orderId } }),
  ]);
  return true;
}
