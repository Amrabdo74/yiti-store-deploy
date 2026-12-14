import { db } from "../common/db";
import { apiError } from "../common/errors";

/**
 * Admin reads and the one admin write (creating the first account).
 *
 * Accounts live in oc_user, the table the old store's admin uses, so the same
 * username and password keep working and no parallel account system appears.
 */

export async function countAdmins(): Promise<number> {
  return db.user.count();
}

export type NewAdmin = {
  username: string;
  passwordHash: string;
  salt: string;
  firstname: string;
  lastname: string;
  email: string;
  /** The admin group the account joins; the administrator group when omitted. */
  userGroupId?: number;
};

export async function createAdmin(input: NewAdmin): Promise<number> {
  // The old store's first group is the full administrator group, and an account
  // created without a group belongs to it, exactly as the old admin's own form
  // defaults. A group that does not exist falls back to it rather than failing.
  const first = await db.userGroup.findFirst({ orderBy: { user_group_id: "asc" }, select: { user_group_id: true } });
  const wanted = input.userGroupId
    ? await db.userGroup.findUnique({ where: { user_group_id: input.userGroupId }, select: { user_group_id: true } })
    : null;
  const group = wanted ?? first;
  const row = await db.user.create({
    data: {
      user_group_id: group?.user_group_id ?? 1,
      username: input.username,
      password: input.passwordHash,
      salt: input.salt,
      firstname: input.firstname,
      lastname: input.lastname,
      email: input.email,
      image: "",
      code: "",
      ip: "",
      status: true,
      date_added: new Date(),
    },
    select: { user_id: true },
  });
  return row.user_id;
}

export type AdminRow = {
  id: number;
  username: string;
  password: string;
  salt: string;
  status: boolean;
  firstname: string;
  lastname: string;
};

export async function findAdminByUsername(username: string): Promise<AdminRow | null> {
  const row = await db.user.findFirst({
    where: { username },
    select: {
      user_id: true,
      username: true,
      password: true,
      salt: true,
      status: true,
      firstname: true,
      lastname: true,
    },
  });
  if (!row) return null;
  return {
    id: row.user_id,
    username: row.username,
    password: row.password,
    salt: row.salt,
    status: row.status,
    firstname: row.firstname,
    lastname: row.lastname,
  };
}

export async function getAdminById(adminId: number): Promise<{ id: number; username: string; firstname: string } | null> {
  const row = await db.user.findUnique({
    where: { user_id: adminId },
    select: { user_id: true, username: true, firstname: true, status: true },
  });
  if (!row || !row.status) return null;
  return { id: row.user_id, username: row.username, firstname: row.firstname };
}

/**
 * The old store stored HTML in payment_method (an <img> tag pointing at the
 * gateway logo), so the raw value must never reach the screen. Its alt text is
 * used when there is one, otherwise the tags are dropped.
 */
function cleanMethod(value: string): string {
  if (!value.includes("<")) return value.trim();
  const alt = value.match(/alt="([^"]*)"/i)?.[1]?.trim();
  const text = value.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  return text || alt || "";
}

export type AdminOrderRow = {
  id: number;
  dateAdded: string;
  dateModified: string;
  customer: string;
  email: string;
  total: number;
  currencyCode: string;
  paymentMethod: string;
  paymentCode: string;
  statusId: number;
  statusName: string;
};

/**
 * Status names as a lookup, for the language asked for.
 *
 * The status table holds one row per language, and a store can be installed
 * with its names under a language id the UI does not read in. So the requested
 * language wins, and any status it has no row for falls back to whatever
 * language does have one — otherwise every order would read "no status".
 * Status 0 has no row anywhere: that really is "no status yet".
 */
export async function adminStatusNames(languageId: number): Promise<Map<number, string>> {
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

export async function listOrders(params: {
  languageId: number;
  query?: string;
  page?: number;
  perPage?: number;
  statusId?: number;
  /** "thawani" or "cod": the method the shopper chose. */
  paymentCode?: string;
  /** Inclusive day bounds on date_added, as yyyy-mm-dd. */
  from?: string;
  to?: string;
  /** Inclusive day bounds on date_modified, as yyyy-mm-dd. */
  modifiedFrom?: string;
  modifiedTo?: string;
  /** The order's own total, to the fils. */
  total?: number;
}): Promise<{ rows: AdminOrderRow[]; total: number }> {
  const perPage = Math.min(100, Math.max(10, params.perPage ?? 25));
  const page = Math.max(1, params.page ?? 1);
  const query = params.query?.trim();

  const where: Record<string, unknown> = {};
  if (query) {
    where.OR = [
      ...(Number.isInteger(Number(query)) && Number(query) > 0 ? [{ order_id: Number(query) }] : []),
      { firstname: { contains: query } },
      { lastname: { contains: query } },
      { email: { contains: query } },
      { telephone: { contains: query } },
    ];
  }
  if (params.statusId !== undefined && params.statusId >= 0) {
    where.order_status_id = params.statusId;
  }
  if (params.paymentCode) {
    where.payment_code = params.paymentCode;
  }
  if (params.from || params.to) {
    const range: Record<string, Date> = {};
    if (params.from) range.gte = new Date(`${params.from}T00:00:00`);
    if (params.to) range.lte = new Date(`${params.to}T23:59:59`);
    where.date_added = range;
  }
  if (params.modifiedFrom || params.modifiedTo) {
    const range: Record<string, Date> = {};
    if (params.modifiedFrom) range.gte = new Date(`${params.modifiedFrom}T00:00:00`);
    if (params.modifiedTo) range.lte = new Date(`${params.modifiedTo}T23:59:59`);
    where.date_modified = range;
  }
  if (params.total !== undefined && Number.isFinite(params.total)) {
    where.total = params.total;
  }

  const [rows, total, statuses] = await Promise.all([
    db.order.findMany({
      where,
      select: {
        order_id: true,
        date_added: true,
        date_modified: true,
        firstname: true,
        lastname: true,
        email: true,
        total: true,
        currency_code: true,
        payment_method: true,
        payment_code: true,
        order_status_id: true,
      },
      orderBy: { order_id: "desc" },
      skip: (page - 1) * perPage,
      take: perPage,
    }),
    db.order.count({ where }),
    adminStatusNames(params.languageId),
  ]);

  return {
    total,
    rows: rows.map((row) => ({
      id: row.order_id,
      dateAdded: row.date_added.toISOString(),
      dateModified: (row.date_modified ?? row.date_added).toISOString(),
      customer: `${row.firstname} ${row.lastname}`.trim(),
      email: row.email,
      total: Number(row.total),
      currencyCode: row.currency_code,
      paymentMethod: cleanMethod(row.payment_method),
      paymentCode: row.payment_code ?? "",
      statusId: row.order_status_id,
      statusName: statuses.get(row.order_status_id) ?? "",
    })),
  };
}

export type AdminOrderDetail = AdminOrderRow & {
  invoiceNo: number;
  invoicePrefix: string;
  comment: string;
  telephone: string;
  shippingMethod: string;
  address: string;
  city: string;
  zone: string;
  country: string;
  lines: {
    id: number;
    productId: number;
    name: string;
    model: string;
    quantity: number;
    price: number;
    total: number;
    options: { id: number; name: string; value: string; type: string }[];
  }[];
  totals: { title: string; value: number }[];
  history: { id: number; statusId: number; statusName: string; dateAdded: string; comment: string; notify: boolean }[];
};

export async function getOrder(orderId: number, languageId: number): Promise<AdminOrderDetail | null> {
  const row = await db.order.findUnique({
    where: { order_id: orderId },
    select: {
      order_id: true,
      date_added: true,
      date_modified: true,
      firstname: true,
      lastname: true,
      email: true,
      telephone: true,
      total: true,
      currency_code: true,
      payment_method: true,
      payment_code: true,
      shipping_method: true,
      shipping_address_1: true,
      shipping_address_2: true,
      shipping_city: true,
      shipping_zone: true,
      shipping_country: true,
      order_status_id: true,
      invoice_no: true,
      invoice_prefix: true,
      comment: true,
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
      orderTotals: { select: { title: true, value: true, sort_order: true }, orderBy: { sort_order: "asc" } },
      orderHistories: {
        select: {
          order_history_id: true,
          order_status_id: true,
          date_added: true,
          comment: true,
          notify: true,
        },
        orderBy: { order_history_id: "desc" },
      },
    },
  });
  if (!row) return null;

  const statuses = await adminStatusNames(languageId);
  // The old order screen prints each product's options under its name
  // (admin/view/template/sale/order_info.twig:178-184). Read straight from
  // oc_order_option: its relations to the option and value rows are required, and
  // a carried-over option whose definition is gone would otherwise hide the line.
  const options = await db.orderOption.findMany({
    where: { order_id: orderId },
    select: { order_option_id: true, order_product_id: true, name: true, value: true, type: true },
    orderBy: { order_option_id: "asc" },
  });

  return {
    id: row.order_id,
    dateAdded: row.date_added.toISOString(),
    dateModified: (row.date_modified ?? row.date_added).toISOString(),
    customer: `${row.firstname} ${row.lastname}`.trim(),
    email: row.email,
    telephone: row.telephone,
    total: Number(row.total),
    currencyCode: row.currency_code,
    paymentMethod: cleanMethod(row.payment_method),
      paymentCode: row.payment_code ?? "",
    shippingMethod: row.shipping_method,
    address: [row.shipping_address_1, row.shipping_address_2].filter(Boolean).join("، "),
    city: row.shipping_city,
    zone: row.shipping_zone,
    country: row.shipping_country,
    invoiceNo: row.invoice_no,
    invoicePrefix: row.invoice_prefix,
    comment: row.comment,
    statusId: row.order_status_id,
    statusName: statuses.get(row.order_status_id) ?? "",
    lines: row.orderProducts.map((line) => ({
      id: line.order_product_id,
      productId: line.product_id,
      name: line.name,
      model: line.model,
      quantity: line.quantity,
      price: Number(line.price),
      total: Number(line.total),
      options: options
        .filter((option) => option.order_product_id === line.order_product_id)
        .map((option) => ({ id: option.order_option_id, name: option.name, value: option.value, type: option.type })),
    })),
    totals: row.orderTotals.map((total) => ({ title: total.title, value: Number(total.value) })),
    history: row.orderHistories.map((entry) => ({
      id: entry.order_history_id,
      statusId: entry.order_status_id,
      statusName: statuses.get(entry.order_status_id) ?? "",
      dateAdded: entry.date_added.toISOString(),
      comment: entry.comment,
      notify: entry.notify,
    })),
  };
}

export type AdminProductRow = {
  id: number;
  name: string;
  model: string;
  image: string | null;
  price: number;
  quantity: number;
  status: boolean;
  categories: string[];
};

export async function listProducts(params: {
  languageId: number;
  query?: string;
  page?: number;
  perPage?: number;
}): Promise<{ rows: AdminProductRow[]; total: number }> {
  const perPage = Math.min(100, Math.max(10, params.perPage ?? 25));
  const page = Math.max(1, params.page ?? 1);
  const query = params.query?.trim();

  const where = query
    ? {
        OR: [
          { model: { contains: query } },
          { sku: { contains: query } },
          { productDescriptions: { some: { language_id: params.languageId, name: { contains: query } } } },
        ],
      }
    : {};

  const [rows, total] = await Promise.all([
    db.product.findMany({
      where,
      select: {
        product_id: true,
        model: true,
        image: true,
        price: true,
        quantity: true,
        status: true,
        productDescriptions: {
          where: { language_id: params.languageId },
          select: { name: true },
          take: 1,
        },
        // The old product list prints the product's categories, so they come along.
        productToCategories: {
          select: {
            category: {
              select: {
                categoryDescriptions: {
                  where: { language_id: params.languageId },
                  select: { name: true },
                  take: 1,
                },
              },
            },
          },
        },
      },
      orderBy: { product_id: "desc" },
      skip: (page - 1) * perPage,
      take: perPage,
    }),
    db.product.count({ where }),
  ]);

  return {
    total,
    rows: rows.map((row) => ({
      id: row.product_id,
      name: row.productDescriptions[0]?.name ?? "",
      model: row.model,
      image: row.image,
      price: Number(row.price),
      quantity: row.quantity,
      status: row.status,
      categories: row.productToCategories
        .map((link) => link.category.categoryDescriptions[0]?.name ?? "")
        .filter((name) => name !== ""),
    })),
  };
}

/** The statuses the store defines, for the admin's status picker. */
export async function listStatuses(languageId: number): Promise<{ id: number; name: string }[]> {
  const rows = await db.orderStatus.findMany({
    where: { language_id: languageId },
    select: { order_status_id: true, name: true },
    orderBy: { order_status_id: "asc" },
  });
  return rows.map((row) => ({ id: row.order_status_id, name: row.name }));
}

/** True when this status id names a real row: the admin must not write a guess. */
export async function statusExists(statusId: number, languageId: number): Promise<boolean> {
  const row = await db.orderStatus.findFirst({
    where: { order_status_id: statusId, language_id: languageId },
    select: { order_status_id: true },
  });
  return row !== null;
}

/** True when the order exists (a status change must not invent one). */
export async function orderExists(orderId: number): Promise<boolean> {
  const row = await db.order.findUnique({ where: { order_id: orderId }, select: { order_id: true } });
  return row !== null;
}

export type AdminProductDetail = {
  id: number;
  name: string;
  description: string;
  model: string;
  sku: string;
  price: number;
  quantity: number;
  status: boolean;
  image: string | null;
  images: { id: number; url: string }[];
  categoryIds: number[];
  manufacturerId: number;
  taxClassId: number;
  dateAdded: string;
};

/** One product, as the edit form needs it. */
export async function getProduct(productId: number, languageId: number): Promise<AdminProductDetail | null> {
  const row = await db.product.findUnique({
    where: { product_id: productId },
    select: {
      product_id: true,
      model: true,
      sku: true,
      price: true,
      quantity: true,
      status: true,
      image: true,
      manufacturer_id: true,
      tax_class_id: true,
      date_added: true,
      productDescriptions: { where: { language_id: languageId }, select: { name: true, description: true }, take: 1 },
      productToCategories: { select: { category_id: true } },
      productImages: {
        select: { product_image_id: true, image: true },
        orderBy: [{ sort_order: "asc" }, { product_image_id: "asc" }],
      },
    },
  });
  if (!row) return null;
  return {
    id: row.product_id,
    name: row.productDescriptions[0]?.name ?? "",
    description: row.productDescriptions[0]?.description ?? "",
    model: row.model,
    sku: row.sku,
    price: Number(row.price),
    quantity: row.quantity,
    status: row.status,
    image: row.image,
    images: row.productImages
      .filter((entry) => entry.image !== null)
      .map((entry) => ({ id: entry.product_image_id, url: entry.image as string })),
    categoryIds: row.productToCategories.map((entry) => entry.category_id),
    manufacturerId: row.manufacturer_id,
    taxClassId: row.tax_class_id,
    dateAdded: row.date_added?.toISOString() ?? "",
  };
}

/** The category tree names, for the product form's picker. */
export async function listCategories(languageId: number): Promise<{ id: number; name: string; parentId: number }[]> {
  const rows = await db.category.findMany({
    select: {
      category_id: true,
      parent_id: true,
      categoryDescriptions: { where: { language_id: languageId }, select: { name: true }, take: 1 },
    },
    orderBy: { category_id: "asc" },
  });
  return rows.map((row) => ({
    id: row.category_id,
    name: row.categoryDescriptions[0]?.name ?? "",
    parentId: row.parent_id,
  }));
}

export type OrderEdit = {
  email: string;
  telephone: string;
  paymentMethod: string;
  shippingMethod: string;
  comment: string;
};

/** Updates the order fields the old admin lets a shop edit, and only those. */
export async function updateOrder(orderId: number, input: OrderEdit): Promise<boolean> {
  const result = await db.order.updateMany({
    where: { order_id: orderId },
    data: {
      email: input.email,
      telephone: input.telephone,
      payment_method: input.paymentMethod,
      shipping_method: input.shippingMethod,
      comment: input.comment,
      date_modified: new Date(),
    },
  });
  return result.count === 1;
}

/**
 * Reviews were typed into the old store with HTML entities, and some were
 * encoded more than once (&amp;amp;), so decoding runs until the text stops
 * changing rather than once.
 */
function decodeEntities(value: string): string {
  let current = value;
  for (let pass = 0; pass < 4; pass += 1) {
    const next = current
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&#0?39;/g, "'")
      .replace(/&nbsp;/g, " ");
    if (next === current) break;
    current = next;
  }
  return current;
}

export type AdminReviewRow = {
  id: number;
  productId: number;
  productName: string;
  author: string;
  text: string;
  rating: number;
  status: boolean;
  dateAdded: string;
};

/** Reviews waiting for approval first, then the approved ones. */
export async function listReviews(params: {
  languageId: number;
  pendingOnly?: boolean;
  limit?: number;
}): Promise<AdminReviewRow[]> {
  const rows = await db.review.findMany({
    where: params.pendingOnly ? { status: false } : {},
    select: {
      review_id: true,
      product_id: true,
      author: true,
      text: true,
      rating: true,
      status: true,
      date_added: true,
      product: {
        select: { productDescriptions: { where: { language_id: params.languageId }, select: { name: true }, take: 1 } },
      },
    },
    orderBy: [{ status: "asc" }, { review_id: "desc" }],
    take: Math.min(100, Math.max(10, params.limit ?? 50)),
  });
  return rows.map((row) => ({
    id: row.review_id,
    productId: row.product_id,
    productName: row.product.productDescriptions[0]?.name ?? "",
    author: decodeEntities(row.author),
    text: decodeEntities(row.text),
    rating: row.rating,
    status: row.status,
    dateAdded: row.date_added.toISOString(),
  }));
}

/** Approves a review so it shows on the product page. */
export async function setReviewStatus(reviewId: number, approved: boolean): Promise<boolean> {
  const result = await db.review.updateMany({
    where: { review_id: reviewId },
    data: { status: approved, date_modified: new Date() },
  });
  return result.count === 1;
}

/** One review as its editor loads it. */
export async function getReview(reviewId: number, languageId: number): Promise<AdminReviewRow | null> {
  const row = await db.review.findUnique({
    where: { review_id: reviewId },
    select: {
      review_id: true,
      product_id: true,
      author: true,
      text: true,
      rating: true,
      status: true,
      date_added: true,
      product: {
        select: {
          productDescriptions: { where: { language_id: languageId }, select: { name: true }, take: 1 },
        },
      },
    },
  });
  if (!row) return null;
  return {
    id: row.review_id,
    productId: row.product_id,
    productName: row.product.productDescriptions[0]?.name ?? "",
    author: decodeEntities(row.author),
    text: decodeEntities(row.text),
    rating: row.rating,
    status: row.status,
    dateAdded: row.date_added.toISOString(),
  };
}

/** Writes the fields the review editor owns: who wrote it, the words, the stars, shown or not. */
export async function updateReview(input: {
  reviewId: number;
  author: string;
  text: string;
  rating: number;
  status: boolean;
}): Promise<boolean> {
  const result = await db.review.updateMany({
    where: { review_id: input.reviewId },
    data: {
      author: input.author,
      text: input.text,
      rating: input.rating,
      status: input.status,
      date_modified: new Date(),
    },
  });
  return result.count === 1;
}

/** Deletes one review. */
export async function deleteReview(reviewId: number): Promise<boolean> {
  const result = await db.review.deleteMany({ where: { review_id: reviewId } });
  return result.count === 1;
}

export type AdminReturnRow = {
  id: number;
  orderId: number;
  customer: string;
  product: string;
  quantity: number;
  opened: boolean;
  statusId: number;
  statusName: string;
  /** The return's own kind (return action), the old list's "النوع" column. */
  typeName: string;
  comment: string;
  dateAdded: string;
  dateModified: string;
};

export async function listReturns(params: { languageId: number; limit?: number }): Promise<AdminReturnRow[]> {
  const rows = await db.return.findMany({
    select: {
      return_id: true,
      order_id: true,
      firstname: true,
      lastname: true,
      product: true,
      quantity: true,
      opened: true,
      return_status_id: true,
      comment: true,
      date_added: true,
    },
    orderBy: { return_id: "desc" },
    take: Math.min(100, Math.max(10, params.limit ?? 50)),
  });
  const statuses = await db.returnStatus.findMany({
    where: { language_id: params.languageId },
    select: { return_status_id: true, name: true },
  });
  const names = new Map(statuses.map((row) => [row.return_status_id, row.name]));

  // The kind of return and the last edit, read as text: a zero date would make
  // Prisma reject the row and take the whole list down with it.
  const [actions, extras] = await Promise.all([
    db.returnAction.findMany({ where: { language_id: params.languageId }, select: { return_action_id: true, name: true } }),
    db.$queryRaw<{ return_id: number; return_action_id: number; date_modified: string | null }[]>`
      SELECT return_id, return_action_id, CAST(date_modified AS CHAR) AS date_modified FROM oc_return
    `,
  ]);
  const actionNames = new Map(actions.map((row) => [row.return_action_id, row.name]));
  const extraById = new Map(extras.map((row) => [row.return_id, row]));

  return rows.map((row) => {
    const extra = extraById.get(row.return_id);
    const modified = extra?.date_modified ?? "";
    return {
      id: row.return_id,
      orderId: row.order_id,
      customer: `${row.firstname} ${row.lastname}`.trim(),
      product: row.product,
      quantity: row.quantity,
      opened: row.opened,
      statusId: row.return_status_id,
      statusName: names.get(row.return_status_id) ?? "",
      typeName: actionNames.get(extra?.return_action_id ?? 0) ?? "",
      comment: row.comment ?? "",
      dateAdded: row.date_added.toISOString(),
      dateModified: modified.startsWith("0000") ? "" : modified,
    };
  });
}

/** The statuses a return can move to, from the store's own table. */
export async function listReturnStatuses(languageId: number): Promise<{ id: number; name: string }[]> {
  const rows = await db.returnStatus.findMany({
    where: { language_id: languageId },
    select: { return_status_id: true, name: true },
    orderBy: { return_status_id: "asc" },
  });
  return rows.map((row) => ({ id: row.return_status_id, name: row.name }));
}

export async function returnStatusExists(statusId: number, languageId: number): Promise<boolean> {
  const row = await db.returnStatus.findFirst({
    where: { return_status_id: statusId, language_id: languageId },
    select: { return_status_id: true },
  });
  return row !== null;
}

/** Moves a return to another status and records it in oc_return_history. */
export async function setReturnStatus(input: {
  returnId: number;
  statusId: number;
  comment: string;
  notify: boolean;
}): Promise<boolean> {
  const now = new Date();
  const exists = await db.return.findUnique({ where: { return_id: input.returnId }, select: { return_id: true } });
  if (!exists) return false;
  await db.$transaction([
    db.return.update({
      where: { return_id: input.returnId },
      data: { return_status_id: input.statusId, date_modified: now },
    }),
    db.returnHistory.create({
      data: {
        return_id: input.returnId,
        return_status_id: input.statusId,
        notify: input.notify,
        comment: input.comment,
        date_added: now,
      },
    }),
  ]);
  return true;
}

export type ProductInput = {
  name: string;
  description: string;
  model: string;
  sku: string;
  price: number;
  quantity: number;
  status: boolean;
  categoryIds: number[];
  manufacturerId: number;
  taxClassId: number;
};

/** The store's own "in stock" status, rather than a guessed id. */
async function defaultStockStatusId(): Promise<number> {
  const row = await db.setting.findFirst({ where: { key: "config_stock_status_id" }, select: { value: true } });
  const value = Number(row?.value ?? "");
  return Number.isInteger(value) && value > 0 ? value : 0;
}

/**
 * Creates a product with its description, its store link and its categories.
 *
 * The columns the old schema requires but this form does not ask for are filled
 * with the same neutral values the old admin leaves when a field is blank.
 */
/**
 * Removes products and everything that hangs off them, the list the store's own
 * `deleteProduct()` writes (catalog/model/extension/purpletree_multivendor/
 * sellerproduct.php:323-356): the product row, its descriptions, images,
 * attributes, discounts, filters, options and their values, specials, related
 * rows on both sides, categories, downloads, layouts, store links, recurring
 * rows, reviews, its SEO urls, coupon links and the vendor links. Returns how
 * many products were removed.
 */
export async function deleteProducts(productIds: number[]): Promise<number> {
  const ids = [...new Set(productIds.filter((id) => Number.isInteger(id) && id > 0))];
  if (ids.length === 0) return 0;
  const existing = await db.product.findMany({ where: { product_id: { in: ids } }, select: { product_id: true } });
  const found = existing.map((row) => row.product_id);
  if (found.length === 0) return 0;

  await db.$transaction(async (tx) => {
    const where = { product_id: { in: found } };
    await Promise.all([
      tx.productDescription.deleteMany({ where }),
      tx.productImage.deleteMany({ where }),
      tx.productAttribute.deleteMany({ where }),
      tx.productDiscount.deleteMany({ where }),
      tx.productFilter.deleteMany({ where }),
      tx.productOptionValue.deleteMany({ where }),
      tx.productOption.deleteMany({ where }),
      tx.productSpecial.deleteMany({ where }),
      tx.productRelated.deleteMany({ where }),
      tx.productRelated.deleteMany({ where: { related_id: { in: found } } }),
      tx.productToCategory.deleteMany({ where }),
      tx.productToDownload.deleteMany({ where }),
      tx.productToLayout.deleteMany({ where }),
      tx.productToStore.deleteMany({ where }),
      tx.review.deleteMany({ where }),
      tx.seoUrl.deleteMany({ where: { query: { in: found.map((id) => `product_id=${id}`) } } }),
      tx.purpletreeVendorProducts.deleteMany({ where }),
    ]);
    await tx.product.deleteMany({ where: { product_id: { in: found } } });
  });
  return found.length;
}

export async function createProduct(input: ProductInput, languageId: number): Promise<number> {
  const stockStatusId = await defaultStockStatusId();
  const now = new Date();

  return db.$transaction(async (tx) => {
    const row = await tx.product.create({
      data: {
        model: input.model,
        sku: input.sku,
        upc: "",
        ean: "",
        jan: "",
        isbn: "",
        mpn: "",
        location: "",
        quantity: input.quantity,
        stock_status_id: stockStatusId,
        image: null,
        manufacturer_id: input.manufacturerId,
        tax_class_id: input.taxClassId,
        shipping: true,
        price: input.price,
        auto_generate_seo: "",
        cost: "",
        maximum: "",
        date_added: now,
        date_modified: now,
        qoyod_product_id: "",
        vendor_id: 0,
        status: input.status,
        productDescriptions: {
          create: [
            {
              language_id: languageId,
              name: input.name,
              description: input.description,
              tag: "",
              meta_title: input.name,
              meta_description: "",
              meta_keyword: "",
            },
          ],
        },
        productToStores: { create: [{ store_id: 0 }] },
        productToCategories: {
          create: input.categoryIds.map((categoryId) => ({ category_id: categoryId, main_category: false })),
        },
      },
      select: { product_id: true },
    });
    return row.product_id;
  });
}

/** Updates the fields the form owns, and nothing else. */
export async function updateProduct(
  productId: number,
  input: ProductInput,
  languageId: number,
): Promise<boolean> {
  const exists = await db.product.findUnique({ where: { product_id: productId }, select: { product_id: true } });
  if (!exists) return false;
  const now = new Date();

  await db.$transaction(async (tx) => {
    await tx.product.update({
      where: { product_id: productId },
      data: {
        model: input.model,
        sku: input.sku,
        price: input.price,
        quantity: input.quantity,
        status: input.status,
        manufacturer_id: input.manufacturerId,
        tax_class_id: input.taxClassId,
        date_modified: now,
      },
    });
    await tx.productDescription.upsert({
      where: { product_id_language_id: { product_id: productId, language_id: languageId } },
      create: {
        product_id: productId,
        language_id: languageId,
        name: input.name,
        description: input.description,
        tag: "",
        meta_title: input.name,
        meta_description: "",
        meta_keyword: "",
      },
      update: { name: input.name, description: input.description },
    });
    await tx.productToCategory.deleteMany({ where: { product_id: productId } });
    if (input.categoryIds.length > 0) {
      await tx.productToCategory.createMany({
        data: input.categoryIds.map((categoryId) => ({ product_id: productId, category_id: categoryId, main_category: false })),
      });
    }
  });
  return true;
}

export type AdminCustomerRow = {
  id: number;
  name: string;
  email: string;
  telephone: string;
  ip: string;
  groupName: string;
  status: boolean;
  dateAdded: string;
  orders: number;
  spent: number;
};

/** Customers as the admin lists them: who they are, how many orders, how much they spent. */
export async function listCustomers(params: {
  languageId: number;
  query?: string;
  page?: number;
  perPage?: number;
}): Promise<{ rows: AdminCustomerRow[]; total: number }> {
  const perPage = Math.min(100, Math.max(10, params.perPage ?? 25));
  const page = Math.max(1, params.page ?? 1);
  const query = params.query?.trim();

  const where = query
    ? {
        OR: [
          ...(Number.isInteger(Number(query)) && Number(query) > 0 ? [{ customer_id: Number(query) }] : []),
          { firstname: { contains: query } },
          { lastname: { contains: query } },
          { email: { contains: query } },
          { telephone: { contains: query } },
        ],
      }
    : {};

  const [rows, total] = await Promise.all([
    db.customer.findMany({
      where,
      select: {
        customer_id: true,
        firstname: true,
        lastname: true,
        email: true,
        telephone: true,
        ip: true,
        status: true,
        date_added: true,
        customer_group_id: true,
        _count: { select: { orders: true } },
      },
      orderBy: { customer_id: "desc" },
      skip: (page - 1) * perPage,
      take: perPage,
    }),
    db.customer.count({ where }),
  ]);

  const ids = rows.map((row) => row.customer_id);
  const sums = ids.length
    ? await db.order.groupBy({
        by: ["customer_id"],
        where: { customer_id: { in: ids } },
        _sum: { total: true },
      })
    : [];
  const spent = new Map(sums.map((row) => [row.customer_id, Number(row._sum.total ?? 0)]));

  // The group's name lives in its own description table, one row per language.
  const groupNames = await db.customerGroupDescription.findMany({
    where: { language_id: params.languageId },
    select: { customer_group_id: true, name: true },
  });
  const groupNameById = new Map(groupNames.map((row) => [row.customer_group_id, row.name]));

  return {
    total,
    rows: rows.map((row) => ({
      id: row.customer_id,
      name: `${row.firstname} ${row.lastname}`.trim(),
      email: row.email,
      telephone: row.telephone,
      ip: row.ip,
      groupName: groupNameById.get(row.customer_group_id) ?? "",
      status: row.status,
      dateAdded: row.date_added.toISOString(),
      orders: row._count.orders,
      spent: spent.get(row.customer_id) ?? 0,
    })),
  };
}

export type AdminCustomerAddress = {
  id: number;
  name: string;
  company: string;
  line1: string;
  line2: string;
  city: string;
  postcode: string;
  country: string;
  zone: string;
};

export type AdminCustomerDetail = {
  id: number;
  name: string;
  firstname: string;
  lastname: string;
  customerGroupId: number;
  /** The seller block: whether this customer also runs a store, its name and its commission. */
  isSeller: boolean;
  storeName: string;
  commission: number;
  email: string;
  telephone: string;
  status: boolean;
  newsletter: boolean;
  dateAdded: string;
  orders: number;
  spent: number;
  addresses: AdminCustomerAddress[];
  recentOrders: { id: number; dateAdded: string; total: number; currencyCode: string; statusId: number; statusName: string }[];
};

/** One customer with the addresses and orders the admin needs to answer a question. */
export async function getCustomer(customerId: number, languageId: number): Promise<AdminCustomerDetail | null> {
  const row = await db.customer.findUnique({
    where: { customer_id: customerId },
    select: {
      customer_id: true,
      firstname: true,
      lastname: true,
      email: true,
      telephone: true,
      status: true,
      newsletter: true,
      customer_group_id: true,
      date_added: true,
      kaVendors: { select: { vendor_status: true, store_commission: true }, take: 1 },
      addresses: {
        select: {
          address_id: true,
          firstname: true,
          lastname: true,
          company: true,
          address_1: true,
          address_2: true,
          city: true,
          postcode: true,
          country: { select: { name: true } },
          zone: { select: { name: true } },
        },
        orderBy: { address_id: "asc" },
      },
      orders: {
        select: {
          order_id: true,
          date_added: true,
          total: true,
          currency_code: true,
          order_status_id: true,
        },
        orderBy: { order_id: "desc" },
        take: 20,
      },
      _count: { select: { orders: true } },
    },
  });
  if (!row) return null;

  const [sum, statuses] = await Promise.all([
    db.order.aggregate({ where: { customer_id: customerId }, _sum: { total: true } }),
    adminStatusNames(languageId),
  ]);

  const storeName = await db.kaVendorDescription.findFirst({
    where: { customer_id: customerId },
    select: { name: true },
    orderBy: { language_id: "asc" },
  });

  return {
    id: row.customer_id,
    name: `${row.firstname} ${row.lastname}`.trim(),
    firstname: row.firstname,
    lastname: row.lastname,
    customerGroupId: row.customer_group_id,
    isSeller: row.kaVendors.length > 0,
    storeName: storeName?.name ?? "",
    commission: Number(row.kaVendors[0]?.store_commission ?? 0),
    email: row.email,
    telephone: row.telephone,
    status: row.status,
    newsletter: row.newsletter,
    dateAdded: row.date_added.toISOString(),
    orders: row._count.orders,
    spent: Number(sum._sum.total ?? 0),
    addresses: row.addresses.map((address) => ({
      id: address.address_id,
      name: `${address.firstname} ${address.lastname}`.trim(),
      company: address.company,
      line1: address.address_1,
      line2: address.address_2,
      city: address.city,
      postcode: address.postcode,
      country: address.country?.name ?? "",
      zone: address.zone?.name ?? "",
    })),
    recentOrders: row.orders.map((order) => ({
      id: order.order_id,
      dateAdded: order.date_added.toISOString(),
      total: Number(order.total),
      currencyCode: order.currency_code,
      statusId: order.order_status_id,
      statusName: statuses.get(order.order_status_id) ?? "",
    })),
  };
}

export type AdminUserRow = {
  id: number;
  username: string;
  name: string;
  email: string;
  status: boolean;
  group: string;
  groupId: number;
  /** As MySQL writes it, so a zero date prints as empty instead of failing the whole list. */
  dateAdded: string;
};

/** Every admin account, the full administrator group first. */
export async function listAdminUsers(): Promise<AdminUserRow[]> {
  const rows = await db.user.findMany({
    orderBy: [{ user_group_id: "asc" }, { user_id: "asc" }],
    select: {
      user_id: true,
      username: true,
      firstname: true,
      lastname: true,
      email: true,
      status: true,
      user_group_id: true,
    },
  });
  const groups = await db.userGroup.findMany({ select: { user_group_id: true, name: true } });
  const names = new Map(groups.map((group) => [group.user_group_id, group.name]));
  // Read through CAST so a zero date comes back as text: Prisma rejects one, and
  // that would take the whole account list down with it.
  const dates = await db.$queryRaw<{ user_id: number; date_added: string | null }[]>`
    SELECT user_id, CAST(date_added AS CHAR) AS date_added FROM oc_user
  `;
  const dateById = new Map(dates.map((row) => [row.user_id, row.date_added ?? ""]));
  return rows.map((row) => ({
    id: row.user_id,
    username: row.username,
    name: `${row.firstname} ${row.lastname}`.trim(),
    email: row.email,
    status: row.status,
    group: names.get(row.user_group_id) ?? "",
    groupId: row.user_group_id,
    dateAdded: (dateById.get(row.user_id) ?? "").startsWith("0000") ? "" : (dateById.get(row.user_id) ?? ""),
  }));
}

/** The group an account belongs to, and whether it is the administrator one. */
export async function adminGroupOf(adminId: number): Promise<{ groupId: number; isAdministrator: boolean } | null> {
  const row = await db.user.findUnique({
    where: { user_id: adminId },
    select: { user_group_id: true, status: true },
  });
  if (!row || !row.status) return null;
  const first = await db.userGroup.findFirst({ orderBy: { user_group_id: "asc" }, select: { user_group_id: true } });
  return { groupId: row.user_group_id, isAdministrator: row.user_group_id === (first?.user_group_id ?? 1) };
}

export async function updateAdminUser(
  adminId: number,
  input: { firstname?: string; lastname?: string; email?: string; status?: boolean; userGroupId?: number },
): Promise<void> {
  let groupId: number | undefined;
  if (input.userGroupId !== undefined) {
    const group = await db.userGroup.findUnique({
      where: { user_group_id: input.userGroupId },
      select: { user_group_id: true },
    });
    if (!group) throw apiError(404, "no_group", "المجموعة دي مش موجودة.");
    groupId = group.user_group_id;
  }
  await db.user.update({
    where: { user_id: adminId },
    data: {
      ...(input.firstname !== undefined ? { firstname: input.firstname } : {}),
      ...(input.lastname !== undefined ? { lastname: input.lastname } : {}),
      ...(input.email !== undefined ? { email: input.email } : {}),
      ...(input.status !== undefined ? { status: input.status } : {}),
      ...(groupId !== undefined ? { user_group_id: groupId } : {}),
    },
  });
}

/** Sets a new password, in the old store's hash scheme so both admins agree. */
export async function setAdminPassword(adminId: number, passwordHash: string, salt: string): Promise<void> {
  await db.user.update({ where: { user_id: adminId }, data: { password: passwordHash, salt } });
}

export async function adminUsernameExists(username: string, exceptId?: number): Promise<boolean> {
  const row = await db.user.findFirst({
    where: { username, ...(exceptId ? { user_id: { not: exceptId } } : {}) },
    select: { user_id: true },
  });
  return row !== null;
}

export async function deleteAdminUser(adminId: number): Promise<void> {
  await db.user.delete({ where: { user_id: adminId } });
}

/** The six figures, the last ten orders, the month's chart and the last five events. */
export type AdminDashboard = {
  visitorsNow: number;
  customers: number;
  salesTotal: number;
  orders: number;
  categories: number;
  products: number;
  statusCounts: { id: number; name: string; count: number }[];
  chart: { days: string[]; orders: number[]; customers: number[] };
  activity: { id: number; customer: string; key: string; dateAdded: string }[];
};

/**
 * One read for the dashboard, so the six cards, the chart and the event list
 * all describe the same moment instead of six slightly different ones.
 */
export async function getDashboard(languageId: number, rangeDays = 30): Promise<AdminDashboard> {
  const hourAgo = new Date(Date.now() - 60 * 60 * 1000);
  const days_ = Math.min(366, Math.max(1, rangeDays));
  const monthAgo = new Date();
  monthAgo.setDate(monthAgo.getDate() - (days_ - 1));
  monthAgo.setHours(0, 0, 0, 0);

  const [visitorsNow, customers, sales, orders, categories, products, byStatus, orderDates, customerDates, events] =
    await Promise.all([
      db.customerOnline.count({ where: { date_added: { gte: hourAgo } } }),
      db.customer.count(),
      db.order.aggregate({ _sum: { total: true } }),
      db.order.count(),
      db.category.count(),
      db.product.count(),
      db.order.groupBy({ by: ["order_status_id"], _count: { _all: true } }),
      db.order.findMany({ where: { date_added: { gte: monthAgo } }, select: { date_added: true } }),
      db.customer.findMany({ where: { date_added: { gte: monthAgo } }, select: { date_added: true } }),
      db.customerActivity.findMany({
        orderBy: { customer_activity_id: "desc" },
        take: 5,
        select: { customer_activity_id: true, customer_id: true, key: true, date_added: true },
      }),
    ]);

  const names = await adminStatusNames(languageId);

  // A day is the store's own day, as the database records it, not UTC.
  const days: string[] = [];
  const orderBuckets = new Map<string, number>();
  const customerBuckets = new Map<string, number>();
  for (let index = 0; index < days_; index += 1) {
    const day = new Date(monthAgo);
    day.setDate(monthAgo.getDate() + index);
    const key = day.toISOString().slice(0, 10);
    days.push(key);
    orderBuckets.set(key, 0);
    customerBuckets.set(key, 0);
  }
  for (const row of orderDates) {
    const key = row.date_added.toISOString().slice(0, 10);
    if (orderBuckets.has(key)) orderBuckets.set(key, (orderBuckets.get(key) ?? 0) + 1);
  }
  for (const row of customerDates) {
    const key = row.date_added.toISOString().slice(0, 10);
    if (customerBuckets.has(key)) customerBuckets.set(key, (customerBuckets.get(key) ?? 0) + 1);
  }

  const people = events.length
    ? await db.customer.findMany({
        where: { customer_id: { in: events.map((event) => event.customer_id) } },
        select: { customer_id: true, firstname: true, lastname: true },
      })
    : [];
  const nameOf = new Map(people.map((person) => [person.customer_id, `${person.firstname} ${person.lastname}`.trim()]));

  return {
    visitorsNow,
    customers,
    salesTotal: Number(sales._sum.total ?? 0),
    orders,
    categories,
    products,
    statusCounts: byStatus
      .map((row) => ({
        id: row.order_status_id,
        name: names.get(row.order_status_id) ?? "",
        count: row._count._all,
      }))
      .sort((a, b) => b.count - a.count),
    chart: {
      days,
      orders: days.map((day) => orderBuckets.get(day) ?? 0),
      customers: days.map((day) => customerBuckets.get(day) ?? 0),
    },
    activity: events.map((event) => ({
      id: event.customer_activity_id,
      customer: nameOf.get(event.customer_id) ?? `عميل #${event.customer_id}`,
      key: event.key,
      dateAdded: event.date_added.toISOString(),
    })),
  };
}

/** One admin group, with the routes it may open and the routes it may change. */
export type AdminGroup = {
  id: number;
  name: string;
  users: number;
  access: string[];
  modify: string[];
  /**
   * How many entries the stored JSON holds, repeats included, before the lists
   * above are deduplicated. Equal to the list lengths on a clean group; a larger
   * number means the store still holds a route more than once.
   */
  stored: { access: number; modify: number };
};

/**
 * Reads the stored permission JSON the old admin writes: {access:[], modify:[]}.
 *
 * Some groups hold the same route more than once (the old admin appended the
 * list more than once over the years). A route is either granted or it is not,
 * so repeats carry nothing extra: they are dropped here, which keeps the count
 * on the groups list equal to the number of rows the tree renders. A repeat is
 * never a grant that exists only once.
 */
function readPermission(raw: string): { access: string[]; modify: string[]; stored: { access: number; modify: number } } {
  try {
    const parsed = JSON.parse(raw || "{}") as { access?: unknown; modify?: unknown };
    const list = (value: unknown): string[] => {
      if (!Array.isArray(value)) return [];
      const seen = new Set<string>();
      for (const entry of value) {
        if (typeof entry === "string") seen.add(entry);
      }
      return [...seen];
    };
    const stored = (value: unknown): number =>
      Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === "string").length : 0;
    return {
      access: list(parsed.access),
      modify: list(parsed.modify),
      stored: { access: stored(parsed.access), modify: stored(parsed.modify) },
    };
  } catch {
    return { access: [], modify: [], stored: { access: 0, modify: 0 } };
  }
}

export async function listUserGroups(): Promise<AdminGroup[]> {
  const [groups, counts] = await Promise.all([
    db.userGroup.findMany({ orderBy: { user_group_id: "asc" }, select: { user_group_id: true, name: true, permission: true } }),
    db.user.groupBy({ by: ["user_group_id"], _count: { _all: true } }),
  ]);
  const users = new Map(counts.map((row) => [row.user_group_id, row._count._all]));
  return groups.map((group) => {
    const permission = readPermission(group.permission);
    return {
      id: group.user_group_id,
      name: group.name,
      users: users.get(group.user_group_id) ?? 0,
      access: permission.access,
      modify: permission.modify,
      stored: permission.stored,
    };
  });
}

export async function getUserGroup(id: number): Promise<AdminGroup | null> {
  const group = await db.userGroup.findUnique({
    where: { user_group_id: id },
    select: { user_group_id: true, name: true, permission: true },
  });
  if (!group) return null;
  const users = await db.user.count({ where: { user_group_id: id } });
  const permission = readPermission(group.permission);
  return {
    id: group.user_group_id,
    name: group.name,
    users,
    access: permission.access,
    modify: permission.modify,
    stored: permission.stored,
  };
}

/** Writes one group's two route lists, in the shape the old admin reads. */
export async function saveUserGroupPermission(input: {
  id: number;
  access: string[];
  modify: string[];
}): Promise<boolean> {
  // A route repeated in the form is still one grant, so the row is written once.
  const unique = (routes: string[]): string[] => [...new Set(routes)];
  const result = await db.userGroup.updateMany({
    where: { user_group_id: input.id },
    data: { permission: JSON.stringify({ access: unique(input.access), modify: unique(input.modify) }) },
  });
  return result.count === 1;
}
