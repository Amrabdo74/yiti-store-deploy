import { db } from "../common/db";
import type { CustomerProfile, OrderDetail, OrderSummary } from "@yiti/shared";
import { toNumber } from "./money";

/**
 * Customer reads and the one write the storefront performs.
 *
 * The old store's customers sign in with the password they already have, so
 * this reads oc_customer directly (salt + password hash) rather than starting
 * a parallel account system.
 */

export type LoginCandidate = {
  id: number;
  firstname: string;
  lastname: string;
  email: string;
  passwordHash: string;
  salt: string;
  status: boolean;
  /** The store language the account was created in, so mail matches it. */
  languageId: number | null;
};

export async function findCustomerByEmail(email: string): Promise<LoginCandidate | null> {
  const row = await db.customer.findFirst({
    where: { email: { equals: email.trim() } },
    select: {
      customer_id: true,
      firstname: true,
      lastname: true,
      email: true,
      password: true,
      salt: true,
      status: true,
      language_id: true,
    },
  });
  if (!row) return null;

  return {
    id: row.customer_id,
    firstname: row.firstname,
    lastname: row.lastname,
    email: row.email,
    passwordHash: row.password,
    salt: row.salt,
    status: row.status,
    languageId: row.language_id,
  };
}

export async function getCustomerProfile(id: number): Promise<CustomerProfile | null> {
  const row = await db.customer.findUnique({
    where: { customer_id: id },
    select: {
      customer_id: true,
      customer_group_id: true,
      firstname: true,
      lastname: true,
      email: true,
      telephone: true,
      date_added: true,
      status: true,
    },
  });
  if (!row || !row.status) return null;

  return {
    id: row.customer_id,
    customerGroupId: row.customer_group_id,
    firstname: row.firstname,
    lastname: row.lastname,
    email: row.email,
    telephone: row.telephone,
    dateAdded: row.date_added.toISOString(),
  };
}

/**
 * Status names, preferring the language asked for.
 *
 * The status table is per language, and a status with no row in that language
 * still has a name in another one, so the fallback keeps the account pages from
 * showing "no status" for an order that has one.
 */
async function orderStatusNames(languageId: number): Promise<Map<number, string>> {
  const rows = await db.orderStatus.findMany({
    select: { order_status_id: true, language_id: true, name: true },
  });
  const names = new Map<number, string>();
  for (const row of rows) {
    if (row.language_id === languageId) names.set(row.order_status_id, row.name);
  }
  for (const row of rows) {
    if (!names.has(row.order_status_id)) names.set(row.order_status_id, row.name);
  }
  return names;
}

/**
 * What to show for an order's status id.
 *
 * 2,235 orders in the store carry order_status_id = 0 and no oc_order_status
 * row exists for 0: the old checkout wrote the order and never gave it a
 * status. That is not a status, so it gets a neutral label rather than a name
 * or a raw number. Any other id with no row is treated the same way.
 */
const STATUS_UNSET_LABEL = "لم تُحدَّد الحالة";

function statusLabel(statusId: number, names: Map<number, string>): string {
  return names.get(statusId) ?? STATUS_UNSET_LABEL;
}

export async function listOrdersForCustomer(
  customerId: number,
  params: { languageId: number; limit?: number },
): Promise<OrderSummary[]> {
  const [rows, statuses] = await Promise.all([
    db.order.findMany({
      where: { customer_id: customerId },
      select: {
        order_id: true,
        order_status_id: true,
        total: true,
        currency_code: true,
        date_added: true,
        _count: { select: { orderProducts: true } },
      },
      orderBy: { date_added: "desc" },
      take: Math.min(50, Math.max(1, params.limit ?? 20)),
    }),
    orderStatusNames(params.languageId),
  ]);

  return rows.map((row) => ({
    id: row.order_id,
    statusId: row.order_status_id,
    statusName: statusLabel(row.order_status_id, statuses),
    total: toNumber(row.total),
    currencyCode: row.currency_code,
    dateAdded: row.date_added.toISOString(),
    itemCount: row._count.orderProducts,
  }));
}

/** One order, only when it belongs to this customer. */
export async function getOrderForCustomer(
  customerId: number,
  orderId: number,
  params: { languageId: number },
): Promise<OrderDetail | null> {
  const row = await db.order.findFirst({
    where: { order_id: orderId, customer_id: customerId },
    select: {
      order_id: true,
      order_status_id: true,
      total: true,
      currency_code: true,
      date_added: true,
      firstname: true,
      lastname: true,
      email: true,
      telephone: true,
      payment_method: true,
      shipping_method: true,
      orderProducts: {
        select: {
          order_product_id: true,
          product_id: true,
          name: true,
          model: true,
          quantity: true,
          price: true,
          total: true,
        },
      },
      orderTotals: {
        select: { title: true, value: true, sort_order: true },
        orderBy: { sort_order: "asc" },
      },
    },
  });
  if (!row) return null;

  const statuses = await orderStatusNames(params.languageId);

  return {
    id: row.order_id,
    statusId: row.order_status_id,
    statusName: statusLabel(row.order_status_id, statuses),
    total: toNumber(row.total),
    currencyCode: row.currency_code,
    dateAdded: row.date_added.toISOString(),
    itemCount: row.orderProducts.length,
    firstname: row.firstname,
    lastname: row.lastname,
    email: row.email,
    telephone: row.telephone,
    paymentMethod: row.payment_method,
    shippingMethod: row.shipping_method,
    lines: row.orderProducts.map((line) => ({
      id: line.order_product_id,
      productId: line.product_id,
      name: line.name,
      model: line.model,
      quantity: line.quantity,
      price: toNumber(line.price),
      total: toNumber(line.total),
    })),
    totals: row.orderTotals.map((total) => ({ title: total.title, value: toNumber(total.value) })),
  };
}

export type NewCustomer = {
  languageId: number;
  firstname: string;
  lastname: string;
  email: string;
  telephone: string;
  passwordHash: string;
  salt: string;
};

/**
 * Creates a customer. Only called when ENABLE_DB_WRITES is on: this writes to
 * the table the live store uses.
 */
export async function createCustomer(input: NewCustomer): Promise<number> {
  const row = await db.customer.create({
    data: {
      customer_group_id: 1,
      store_id: 0,
      firstname: input.firstname,
      lastname: input.lastname,
      email: input.email,
      telephone: input.telephone,
      password: input.passwordHash,
      salt: input.salt,
      language_id: input.languageId,
      fax: "",
      newsletter: false,
      address_id: 0,
      safe: false,
      ip: "",
      status: true,
      token: "",
      date_added: new Date(),
      custom_field: "",
      code: "",
    },
    select: { customer_id: true },
  });
  return row.customer_id;
}

export async function emailExists(email: string): Promise<boolean> {
  const row = await db.customer.findFirst({
    where: { email: { equals: email.trim() } },
    select: { customer_id: true },
  });
  return row !== null;
}

/** The account behind a phone number, for the WhatsApp sign-in. */
export async function findCustomerByPhone(telephone: string): Promise<LoginCandidate | null> {
  const digits = telephone.replace(/\D/g, "");
  if (digits.length < 8) return null;

  const rows = await db.customer.findMany({
    where: { telephone: { contains: digits.slice(-9) } },
    select: {
      customer_id: true,
      firstname: true,
      lastname: true,
      email: true,
      password: true,
      salt: true,
      status: true,
      telephone: true,
      language_id: true,
    },
    take: 5,
  });
  const row = rows.find((candidate) => candidate.telephone.replace(/\D/g, "").endsWith(digits.slice(-9)));
  if (!row) return null;

  return {
    id: row.customer_id,
    firstname: row.firstname,
    lastname: row.lastname,
    email: row.email,
    passwordHash: row.password,
    salt: row.salt,
    status: row.status,
    languageId: row.language_id,
  };
}

/** Sets a new password on a customer, keeping the old store's hash scheme. */
export async function updateCustomerPassword(
  customerId: number,
  passwordHash: string,
  salt: string,
): Promise<void> {
  await db.customer.update({
    where: { customer_id: customerId },
    data: { password: passwordHash, salt },
  });
}
