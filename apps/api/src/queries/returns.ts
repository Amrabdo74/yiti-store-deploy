import { db } from "../common/db";

/** The customer's own return requests (oc_return). */
export type ReturnRow = {
  id: number;
  orderId: number;
  productId: number;
  product: string;
  quantity: number;
  opened: boolean;
  statusName: string;
  comment: string;
  dateAdded: string;
};

export async function listReturnsForCustomer(customerId: number, languageId: number): Promise<ReturnRow[]> {
  const rows = await db.return.findMany({
    where: { customer_id: customerId },
    select: {
      return_id: true,
      order_id: true,
      product_id: true,
      product: true,
      quantity: true,
      opened: true,
      return_status_id: true,
      comment: true,
      date_added: true,
    },
    orderBy: { return_id: "desc" },
    take: 50,
  });

  const statuses = await db.returnStatus.findMany({
    where: { language_id: languageId },
    select: { return_status_id: true, name: true },
  });
  const names = new Map(statuses.map((row) => [row.return_status_id, row.name]));

  return rows.map((row) => ({
    id: row.return_id,
    orderId: row.order_id,
    productId: row.product_id,
    product: row.product,
    quantity: row.quantity,
    opened: row.opened,
    statusName: names.get(row.return_status_id) ?? "",
    comment: row.comment ?? "",
    dateAdded: row.date_added.toISOString(),
  }));
}

/** The reasons the store defines, for the return form. */
export async function listReturnReasons(languageId: number): Promise<{ id: number; name: string }[]> {
  const rows = await db.returnReason.findMany({
    where: { language_id: languageId },
    select: { return_reason_id: true, name: true },
    orderBy: { return_reason_id: "asc" },
  });
  return rows.map((row) => ({ id: row.return_reason_id, name: row.name }));
}

/**
 * The status a new return starts in.
 *
 * It is `config_return_status_id`, not `config_return_id`: the latter is the
 * return *action*, and in this store it points at 5, an id no row in
 * oc_return_status has. Reading the right key is what gives the request a
 * status name at all.
 */
export async function initialReturnStatusId(): Promise<number> {
  const row = await db.setting.findFirst({
    where: { key: "config_return_status_id" },
    select: { value: true },
  });
  const value = Number(row?.value ?? "");
  return Number.isInteger(value) && value > 0 ? value : 0;
}

export type NewReturn = {
  orderId: number;
  productId: number;
  quantity: number;
  opened: boolean;
  reasonId: number;
  comment: string;
};

/**
 * Writes a return request for one line of the customer's own order.
 *
 * The order and the product are checked against the customer's own orders, so a
 * request cannot name an order or a product that is not theirs.
 */
export async function createReturn(
  owner: { customerId: number } | { email: string },
  input: NewReturn,
): Promise<{ returnId: number } | { error: "order" | "line" }> {
  const customerId = "customerId" in owner ? owner.customerId : 0;
  const order = await db.order.findFirst({
    where:
      "customerId" in owner
        ? { order_id: input.orderId, customer_id: owner.customerId }
        : { order_id: input.orderId, email: owner.email },
    select: {
      order_id: true,
      firstname: true,
      lastname: true,
      email: true,
      telephone: true,
      date_added: true,
      orderProducts: {
        where: { product_id: input.productId },
        select: { product_id: true, name: true, model: true, quantity: true },
      },
    },
  });
  if (!order) return { error: "order" };

  const line = order.orderProducts[0];
  if (!line) return { error: "line" };
  if (input.quantity < 1 || input.quantity > line.quantity) return { error: "line" };

  const statusId = await initialReturnStatusId();
  const now = new Date();

  const created = await db.$transaction(async (tx) => {
    const row = await tx.return.create({
      data: {
        order_id: order.order_id,
        product_id: line.product_id,
        customer_id: customerId,
        firstname: order.firstname,
        lastname: order.lastname,
        email: order.email,
        telephone: order.telephone,
        product: line.name,
        model: line.model,
        quantity: input.quantity,
        opened: input.opened,
        return_reason_id: input.reasonId,
        return_action_id: 0,
        return_status_id: statusId,
        comment: input.comment,
        date_ordered: order.date_added,
        date_added: now,
        date_modified: now,
      },
      select: { return_id: true },
    });
    await tx.returnHistory.create({
      data: {
        return_id: row.return_id,
        return_status_id: statusId,
        notify: false,
        comment: input.comment,
        date_added: now,
      },
    });
    return row;
  });

  return { returnId: created.return_id };
}

/**
 * The lines of an order, for the guest return form.
 *
 * A guest has no session, so the order is opened with the email it was placed
 * with: the pair is the proof, and a wrong pair answers exactly like a missing
 * order.
 */
export async function guestOrderLines(
  orderId: number,
  email: string,
): Promise<{ id: number; name: string; quantity: number }[] | null> {
  const order = await db.order.findFirst({
    where: { order_id: orderId, email: email.trim().toLowerCase() },
    select: { order_id: true, orderProducts: { select: { product_id: true, name: true, quantity: true } } },
  });
  if (!order) return null;
  return order.orderProducts.map((line) => ({ id: line.product_id, name: line.name, quantity: line.quantity }));
}
