import { BadRequestException, NotFoundException } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { db } from "../common/db";
import { dateOr, dateOrNull, oldDateDay, oldDateSql } from "../common/old-dates";
import { toNumber } from "./money";

/**
 * Seller reads.
 *
 * PurpleTree keeps the seller as a customer row: every `seller_id` in its
 * tables points at oc_customer.customer_id, and the shop itself lives in
 * oc_purpletree_vendor_stores. Nothing is duplicated here, so a seller signs in
 * with the same password the storefront already knows.
 */

export type SellerCandidate = {
  id: number;
  firstname: string;
  lastname: string;
  email: string;
  telephone: string;
  passwordHash: string;
  salt: string;
  status: boolean;
};

export type SellerStore = {
  id: number;
  name: string;
  logo: string | null;
  banner: string | null;
  email: string;
  phone: string;
  city: string;
  country: number;
  /** The zone the seller picked at registration, as a name for the dashboard. */
  state: string;
  area: string;
  /** What the admin pays the seller with, filled at registration. */
  bankDetails: string;
  tin: string;
  paypal: string;
  status: boolean;
  removed: boolean;
  commission: number | null;
  createdAt: string;
};

export type SellerProfile = {
  sellerId: number;
  firstname: string;
  lastname: string;
  email: string;
  telephone: string;
  status: boolean;
  store: SellerStore | null;
};

const sellerSelect = {
  customer_id: true,
  firstname: true,
  lastname: true,
  email: true,
  telephone: true,
  password: true,
  salt: true,
  status: true,
} as const;

function toCandidate(row: {
  customer_id: number;
  firstname: string;
  lastname: string;
  email: string;
  telephone: string;
  password: string;
  salt: string;
  status: boolean;
}): SellerCandidate {
  return {
    id: row.customer_id,
    firstname: row.firstname,
    lastname: row.lastname,
    email: row.email,
    telephone: row.telephone,
    passwordHash: row.password,
    salt: row.salt,
    status: row.status,
  };
}

/** A customer counts as a seller once PurpleTree has a shop row for them. */
export async function findSellerByEmail(email: string): Promise<SellerCandidate | null> {
  const row = await db.customer.findFirst({
    where: { email: { equals: email.trim() }, purpletreeVendorStores: { some: {} } },
    select: sellerSelect,
  });
  return row ? toCandidate(row) : null;
}

export async function findSellerByPhone(phone: string): Promise<SellerCandidate | null> {
  const digits = phone.replace(/[^\d]/g, "");
  if (digits === "") return null;

  // The store keeps phones as typed, with or without a country code, so the
  // match is on the last nine digits rather than on the exact string.
  const tail = digits.slice(-9);
  const row = await db.customer.findFirst({
    where: {
      telephone: { contains: tail },
      purpletreeVendorStores: { some: {} },
    },
    select: sellerSelect,
  });
  return row ? toCandidate(row) : null;
}

/** The shop a seller signs in to; the oldest row wins when there are several. */
export async function getSellerStore(sellerId: number): Promise<SellerStore | null> {
  const row = await db.purpletreeVendorStores.findFirst({
    where: { seller_id: sellerId },
    orderBy: { id: "asc" },
    select: {
      id: true,
      store_name: true,
      store_logo: true,
      store_banner: true,
      store_email: true,
      store_phone: true,
      store_city: true,
      store_country: true,
      store_state: true,
      store_area: true,
      store_status: true,
      is_removed: true,
      store_commission: true,
      store_created_at: true,
      store_bank_details: true,
      store_tin: true,
      seller_paypal_id: true,
    },
  });
  if (!row) return null;

  const zone = row.store_state
    ? await db.zone.findFirst({ where: { zone_id: row.store_state }, select: { name: true } })
    : null;

  return {
    id: row.id,
    name: row.store_name,
    logo: row.store_logo || null,
    banner: row.store_banner || null,
    email: row.store_email,
    phone: row.store_phone,
    city: row.store_city,
    country: row.store_country,
    state: zone?.name ?? "",
    area: row.store_area,
    bankDetails: row.store_bank_details,
    tin: row.store_tin,
    paypal: row.seller_paypal_id,
    status: row.store_status,
    removed: row.is_removed,
    commission: row.store_commission === null ? null : toNumber(row.store_commission),
    createdAt: row.store_created_at.toISOString(),
  };
}

export async function getSellerProfile(sellerId: number): Promise<SellerProfile | null> {
  const row = await db.customer.findUnique({
    where: { customer_id: sellerId },
    select: {
      customer_id: true,
      firstname: true,
      lastname: true,
      email: true,
      telephone: true,
      status: true,
    },
  });
  if (!row) return null;

  return {
    sellerId: row.customer_id,
    firstname: row.firstname,
    lastname: row.lastname,
    email: row.email,
    telephone: row.telephone,
    status: row.status,
    store: await getSellerStore(row.customer_id),
  };
}

export type StoreListing = {
  id: number;
  name: string;
  logo: string | null;
  banner: string | null;
  city: string;
  area: string;
  country: string;
};

export type StorePage = StoreListing & {
  description: string;
  email: string;
  phone: string;
  shippingPolicy: string;
  returnPolicy: string;
  social: { facebook: string | null; instagram: string | null; twitter: string | null; whatsapp: string | null; website: string | null };
  timings: { day: string; open: string; close: string }[];
  productCount: number;
};

/**
 * Shops the storefront may show.
 *
 * PurpleTree keeps every shop it ever created, including closed ones and shops
 * whose seller was removed, so a public page filters on both switches.
 */
const publishedStore: Prisma.PurpletreeVendorStoresWhereInput = {
  store_status: true,
  is_removed: false,
};

/**
 * A shop worth listing.
 *
 * The old database keeps 579 published shops, but 527 of them never had a
 * product approved: their names and cities are leftovers, and listing them
 * makes the shops page look broken. A shop appears in the list once it has at
 * least one product a customer can actually buy.
 */
const listedStore: Prisma.PurpletreeVendorStoresWhereInput = {
  ...publishedStore,
  seller: {
    purpletreeVendorProducts: {
      some: {
        is_approved: true,
        product: { status: true, productToStores: { some: { store_id: 0 } } },
      },
    },
  },
};

function timeLabel(value: Date): string {
  return value.toISOString().slice(11, 16);
}

export async function listPublicStores(params: {
  q?: string;
  page?: number;
  perPage?: number;
}): Promise<{ items: StoreListing[]; total: number }> {
  const perPage = Math.min(48, Math.max(1, Math.trunc(params.perPage ?? 24)));
  const page = Math.max(1, Math.trunc(params.page ?? 1));
  const search = params.q?.trim();

  const where = {
    ...listedStore,
    ...(search ? { store_name: { contains: search } } : {}),
  };

  const [rows, total] = await db.$transaction([
    db.purpletreeVendorStores.findMany({
      where,
      orderBy: [{ sort_order: "asc" }, { store_name: "asc" }],
      skip: (page - 1) * perPage,
      take: perPage,
      select: {
        id: true,
        store_name: true,
        store_logo: true,
        store_banner: true,
        store_city: true,
        store_area: true,
        store_country: true,
      },
    }),
    db.purpletreeVendorStores.count({ where }),
  ]);

  const countries = await countryNames(rows.map((row) => row.store_country));
  return {
    items: rows.map((row) => ({
      id: row.id,
      name: row.store_name,
      logo: row.store_logo || null,
      banner: row.store_banner || null,
      city: row.store_city,
      area: row.store_area,
      country: countries.get(row.store_country) ?? "",
    })),
    total,
  };
}

async function countryNames(ids: number[]): Promise<Map<number, string>> {
  const unique = [...new Set(ids.filter((id) => id > 0))];
  if (unique.length === 0) return new Map();
  const rows = await db.country.findMany({
    where: { country_id: { in: unique } },
    select: { country_id: true, name: true },
  });
  return new Map(rows.map((row) => [row.country_id, row.name]));
}

export async function getPublicStore(id: number): Promise<StorePage | null> {
  const row = await db.purpletreeVendorStores.findFirst({
    where: { id, ...publishedStore },
    select: {
      id: true,
      seller_id: true,
      store_name: true,
      store_logo: true,
      store_banner: true,
      store_description: true,
      store_email: true,
      store_phone: true,
      store_city: true,
      store_area: true,
      store_country: true,
      store_shipping_policy: true,
      store_return_policy: true,
      store_timings: true,
    },
  });
  if (!row) return null;

  const [countries, social, times, productCount] = await Promise.all([
    countryNames([row.store_country]),
    db.purpletreeVendorSocialLinks.findFirst({
      where: { store_id: row.id },
      select: {
        facebook_link: true,
        instagram_link: true,
        twitter_link: true,
        whatsapp_link: true,
        wesbsite_link: true,
      },
    }),
    db.purpletreeVendorStoreTime.findMany({
      where: { store_id: row.id },
      orderBy: { day_id: "asc" },
      select: { day_name: true, open_time: true, close_time: true },
    }),
    // The same rules the listing applies, so the count on the page matches the
    // products it shows: approved, still enabled, and in the storefront's store.
    db.purpletreeVendorProducts.count({
      where: {
        seller_id: row.seller_id,
        is_approved: true,
        product: { status: true, productToStores: { some: { store_id: 0 } } },
      },
    }),
  ]);

  return {
    id: row.id,
    name: row.store_name,
    logo: row.store_logo || null,
    banner: row.store_banner || null,
    description: row.store_description,
    email: row.store_email,
    phone: row.store_phone,
    city: row.store_city,
    area: row.store_area,
    country: countries.get(row.store_country) ?? "",
    shippingPolicy: row.store_shipping_policy,
    returnPolicy: row.store_return_policy,
    social: {
      facebook: social?.facebook_link || null,
      instagram: social?.instagram_link || null,
      twitter: social?.twitter_link || null,
      whatsapp: social?.whatsapp_link || null,
      website: social?.wesbsite_link || null,
    },
    timings: times.map((time) => ({
      day: time.day_name,
      open: timeLabel(time.open_time),
      close: timeLabel(time.close_time),
    })),
    productCount,
  };
}

/** The seller id behind a shop, for the product listing. */
export async function getStoreSellerId(id: number): Promise<number | null> {
  const row = await db.purpletreeVendorStores.findFirst({
    where: { id, ...publishedStore },
    select: { seller_id: true },
  });
  return row?.seller_id ?? null;
}

export type AdminVendorRow = {
  storeId: number;
  sellerId: number;
  storeName: string;
  owner: string;
  email: string;
  phone: string;
  /** عنوان المحل, the old list's own column. */
  address: string;
  published: boolean;
  removed: boolean;
  products: number;
  orders: number;
  createdAt: string;
};

/** The admin's seller list: every shop, published or not, with its counts. */
export async function listAdminVendors(params: {
  q?: string;
  published?: boolean;
  page?: number;
  perPage?: number;
}): Promise<{ items: AdminVendorRow[]; total: number }> {
  const perPage = Math.min(100, Math.max(10, Math.trunc(params.perPage ?? 25)));
  const page = Math.max(1, Math.trunc(params.page ?? 1));
  const search = params.q?.trim();

  const where = {
    ...(params.published === undefined ? {} : { store_status: params.published }),
    ...(search
      ? { OR: [{ store_name: { contains: search } }, { store_email: { contains: search } }] }
      : {}),
  };

  const [rows, total] = await db.$transaction([
    db.purpletreeVendorStores.findMany({
      where,
      orderBy: { store_created_at: "desc" },
      skip: (page - 1) * perPage,
      take: perPage,
      select: {
        id: true,
        seller_id: true,
        store_name: true,
        store_email: true,
        store_phone: true,
        store_address: true,
        store_city: true,
        store_status: true,
        is_removed: true,
        store_created_at: true,
      },
    }),
    db.purpletreeVendorStores.count({ where }),
  ]);

  const sellerIds = [...new Set(rows.map((row) => row.seller_id))];
  const [owners, productCounts, orderCounts] = await Promise.all([
    db.customer.findMany({
      where: { customer_id: { in: sellerIds } },
      select: { customer_id: true, firstname: true, lastname: true },
    }),
    db.purpletreeVendorProducts.groupBy({
      by: ["seller_id"],
      where: { seller_id: { in: sellerIds } },
      _count: { _all: true },
    }),
    db.purpletreeVendorOrders.groupBy({
      by: ["seller_id"],
      where: { seller_id: { in: sellerIds } },
      _count: { _all: true },
    }),
  ]);

  const ownerNames = new Map(
    owners.map((owner) => [owner.customer_id, `${owner.firstname} ${owner.lastname}`.trim()]),
  );
  const products = new Map(productCounts.map((row) => [row.seller_id, row._count._all]));
  const orders = new Map(orderCounts.map((row) => [row.seller_id, row._count._all]));

  return {
    items: rows.map((row) => ({
      storeId: row.id,
      sellerId: row.seller_id,
      storeName: row.store_name,
      owner: ownerNames.get(row.seller_id) ?? "",
      email: row.store_email,
      phone: row.store_phone,
      address: row.store_address || row.store_city || "",
      published: row.store_status,
      removed: row.is_removed,
      products: products.get(row.seller_id) ?? 0,
      orders: orders.get(row.seller_id) ?? 0,
      createdAt: row.store_created_at.toISOString(),
    })),
    total,
  };
}

export type AdminVendorDetail = AdminVendorRow & {
  city: string;
  area: string;
  commission: number | null;
  recentOrders: {
    orderId: number;
    quantity: number;
    total: number;
    statusId: number;
    createdAt: string;
  }[];
};

export async function getAdminVendor(storeId: number): Promise<AdminVendorDetail | null> {
  const row = await db.purpletreeVendorStores.findUnique({
    where: { id: storeId },
    select: {
      id: true,
      seller_id: true,
      store_name: true,
      store_email: true,
      store_phone: true,
      store_address: true,
      store_city: true,
      store_area: true,
      store_status: true,
      is_removed: true,
      store_commission: true,
      store_created_at: true,
    },
  });
  if (!row) return null;

  const [owner, products, orders, recent] = await Promise.all([
    db.customer.findUnique({
      where: { customer_id: row.seller_id },
      select: { firstname: true, lastname: true },
    }),
    db.purpletreeVendorProducts.count({ where: { seller_id: row.seller_id } }),
    db.purpletreeVendorOrders.count({ where: { seller_id: row.seller_id } }),
    db.purpletreeVendorOrders.findMany({
      where: { seller_id: row.seller_id },
      orderBy: { created_at: "desc" },
      take: 10,
      select: {
        order_id: true,
        quantity: true,
        total_price: true,
        order_status_id: true,
        created_at: true,
      },
    }),
  ]);

  return {
    storeId: row.id,
    sellerId: row.seller_id,
    storeName: row.store_name,
    owner: owner ? `${owner.firstname} ${owner.lastname}`.trim() : "",
    email: row.store_email,
    phone: row.store_phone,
    address: row.store_address || row.store_city || "",
    published: row.store_status,
    removed: row.is_removed,
    products,
    orders,
    createdAt: row.store_created_at.toISOString(),
    city: row.store_city,
    area: row.store_area,
    commission: row.store_commission === null ? null : toNumber(row.store_commission),
    recentOrders: recent.map((order) => ({
      orderId: order.order_id,
      quantity: order.quantity,
      total: toNumber(order.total_price),
      statusId: order.order_status_id,
      createdAt: order.created_at.toISOString(),
    })),
  };
}

export type SellerProductRow = {
  productId: number;
  name: string;
  model: string | null;
  price: number;
  quantity: number;
  enabled: boolean;
  approved: boolean;
  featured: boolean;
};

/**
 * The seller's own products.
 *
 * Read from the PurpleTree link table, because that is what says a product
 * belongs to a shop. A product row that no longer exists is skipped by the
 * relation rather than shown as an empty line.
 */
export async function listSellerProducts(
  sellerId: number,
  params: { languageId: number; q?: string; page?: number; perPage?: number },
): Promise<{ items: SellerProductRow[]; total: number }> {
  const perPage = Math.min(100, Math.max(10, Math.trunc(params.perPage ?? 25)));
  const page = Math.max(1, Math.trunc(params.page ?? 1));
  const search = params.q?.trim();

  const where: Prisma.PurpletreeVendorProductsWhereInput = {
    seller_id: sellerId,
    ...(search ? { product: { productDescriptions: { some: { name: { contains: search } } } } } : {}),
  };

  const [rows, total] = await db.$transaction([
    db.purpletreeVendorProducts.findMany({
      where,
      orderBy: { id: "desc" },
      skip: (page - 1) * perPage,
      take: perPage,
      select: {
        product_id: true,
        is_approved: true,
        is_featured: true,
        is_category_featured: true,
        product: {
          select: {
            image: true,
            price: true,
            quantity: true,
            status: true,
            model: true,
            productDescriptions: {
              where: { language_id: params.languageId },
              select: { name: true },
              take: 1,
            },
          },
        },
      },
    }),
    db.purpletreeVendorProducts.count({ where }),
  ]);

  // A carried-over row can point at a product that no longer exists (238 of them in this
  // data). The old list joins on the product, so such a row is not a product there either.
  const items = rows.flatMap((row) => {
    if (!row.product) return [];
    return [
      {
        productId: row.product_id,
        name: row.product.productDescriptions[0]?.name ?? "",
        model: row.product.model || null,
        price: toNumber(row.product.price),
        quantity: row.product.quantity,
        enabled: row.product.status,
        approved: row.is_approved,
        featured: row.is_featured > 0,
        categoryFeatured: row.is_category_featured > 0,
        image: row.product.image || null,
      },
    ];
  });

  return { items, total };
}

/** A created_at window from two YYYY-MM-DD days, inclusive of the whole end day. */
function dateRange(from?: string, to?: string): { gte?: Date; lte?: Date } | undefined {
  const start = from && /^\d{4}-\d{2}-\d{2}$/.test(from) ? new Date(`${from}T00:00:00`) : null;
  const end = to && /^\d{4}-\d{2}-\d{2}$/.test(to) ? new Date(`${to}T23:59:59`) : null;
  if (!start && !end) return undefined;
  return { ...(start ? { gte: start } : {}), ...(end ? { lte: end } : {}) };
}

export type SellerOrderRow = {
  vendorOrderId: number;
  orderId: number;
  customer: string;
  statusName: string;
  adminStatus: string;
  /** The old screen highlights an order the seller has not opened yet. */
  seen: boolean;
  commission: number;
  total: number;
  shipping: number;
  createdAt: string;
  updatedAt: string;
};

/**
 * The seller's order lines.
 *
 * PurpleTree keeps one row per (order, product, seller) in
 * oc_purpletree_vendor_orders, so this is the seller's own view of an order and
 * not the whole basket. Status names come from the store's own status table.
 */
export async function listSellerOrders(
  sellerId: number,
  params: {
    languageId: number;
    page?: number;
    perPage?: number;
    statusId?: number;
    /** The store order's own status, the old screen's «حالة المسؤول». */
    adminStatusId?: number;
    from?: string;
    to?: string;
  },
): Promise<{
  items: SellerOrderRow[];
  total: number;
  totals: { sale: number; commission: number; pay: number };
  statuses: { id: number; name: string }[];
}> {
  const perPage = Math.min(100, Math.max(10, Math.trunc(params.perPage ?? 25)));
  const page = Math.max(1, Math.trunc(params.page ?? 1));
  const range = dateRange(params.from, params.to);
  const where = {
    seller_id: sellerId,
    ...(params.statusId !== undefined ? { order_status_id: params.statusId } : {}),
    ...(range ? { created_at: range } : {}),
  };

  const [rows, total, statuses] = await Promise.all([
    db.purpletreeVendorOrders.findMany({
      where,
      orderBy: { created_at: "desc" },
      skip: (page - 1) * perPage,
      take: perPage,
      select: {
        id: true,
        order_id: true,
        total_price: true,
        shipping: true,
        order_status_id: true,
        seen: true,
        created_at: true,
        updated_at: true,
      },
    }),
    db.purpletreeVendorOrders.count({ where }),
    db.orderStatus.findMany({
      where: { language_id: params.languageId },
      select: { order_status_id: true, name: true },
    }).then(async (rows) =>
      // A status table that has no rows for the language being browsed would leave
      // every الحالة cell empty; the old store falls back rather than printing
      // nothing, and so does this.
      rows.length > 0
        ? rows
        : db.orderStatus.findMany({ select: { order_status_id: true, name: true }, orderBy: { language_id: "asc" } }),
    ),
  ]);

  const names = new Map(statuses.map((status) => [status.order_status_id, status.name]));
  const orderIds = [...new Set(rows.map((row) => row.order_id))];
  // The old screen's three figures (controller sellerorder.php:130-170) run over
  // every order the filter matches, not only the page: مجموع البيع is the seller's
  // own total per order from oc_purpletree_order_total (code 'total'), and the
  // commission and the payable only count orders the admin and the seller have
  // both moved to the store's commission status.
  const allRows = await db.purpletreeVendorOrders.findMany({
    where,
    select: { id: true, order_id: true, order_status_id: true },
  });
  const allOrderIds = [...new Set(allRows.map((row) => row.order_id))];
  const [allOrders, saleTotals, commissionTotals, commissionStatusSetting] = await Promise.all([
    allOrderIds.length
      ? db.order.findMany({ where: { order_id: { in: allOrderIds } }, select: { order_id: true, order_status_id: true } })
      : [],
    db.purpletreeOrderTotal.findMany({
      where: { seller_id: sellerId, code: "total", ...(allOrderIds.length ? { order_id: { in: allOrderIds } } : {}) },
      select: { order_id: true, value: true },
    }),
    db.purpletreeVendorCommissions.groupBy({
      by: ["order_id"],
      where: { seller_id: sellerId, ...(allOrderIds.length ? { order_id: { in: allOrderIds } } : {}) },
      _sum: { commission: true },
    }),
    db.setting.findFirst({ where: { key: "module_purpletree_multivendor_commission_status" }, select: { value: true } }),
  ]);
  const orderStatusById = new Map(allOrders.map((row) => [row.order_id, row.order_status_id]));
  const commissionStatus = Number(commissionStatusSetting?.value ?? "") || 0;
  const saleByOrder = new Map(saleTotals.map((row) => [row.order_id, toNumber(row.value)]));
  const commissionByOrder = new Map(commissionTotals.map((row) => [row.order_id, Number(row._sum.commission ?? 0)]));
  // One figure per ORDER, not per vendor row: a shop can have several rows for the
  // same order (one per product), and the old screen looped over orders.
  const totals = { sale: 0, commission: 0, pay: 0 };
  const sellerStatusByOrder = new Map<number, number>();
  for (const row of allRows) {
    // The seller's own status counts when any of their rows for the order is at it.
    if (row.order_status_id === commissionStatus) sellerStatusByOrder.set(row.order_id, row.order_status_id);
    else if (!sellerStatusByOrder.has(row.order_id)) sellerStatusByOrder.set(row.order_id, row.order_status_id);
  }
  for (const orderId of allOrderIds) {
    const sale = saleByOrder.get(orderId) ?? 0;
    totals.sale += sale;
    if (commissionStatus !== 0 && orderStatusById.get(orderId) === commissionStatus && sellerStatusByOrder.get(orderId) === commissionStatus) {
      totals.pay += sale;
      totals.commission += commissionByOrder.get(orderId) ?? 0;
    }
  }
  if (params.adminStatusId !== undefined) {
    // The admin-status filter narrows what the page shows after the totals, the
    // way the old screen's own query did.
    const keep = new Set(allOrders.filter((row) => row.order_status_id === params.adminStatusId).map((row) => row.order_id));
    const filtered = rows.filter((row) => keep.has(row.order_id));
    rows.length = 0;
    rows.push(...filtered);
  }
  const vendorOrderIds = rows.map((row) => row.id);
  const [orders, commissionRows] = await Promise.all([
    orderIds.length
      ? db.order.findMany({
          where: { order_id: { in: orderIds } },
          select: { order_id: true, firstname: true, lastname: true },
        })
      : [],
    vendorOrderIds.length
      ? db.purpletreeVendorCommissions.findMany({
          where: { vendor_order_table_id: { in: vendorOrderIds } },
          select: { vendor_order_table_id: true, commission: true },
        })
      : [],
  ]);
  const customerByOrder = new Map(orders.map((row) => [row.order_id, `${row.firstname} ${row.lastname}`.trim()]));
  const commissionByVendorOrder = new Map<number, number>();
  for (const row of commissionRows) {
    commissionByVendorOrder.set(
      row.vendor_order_table_id,
      (commissionByVendorOrder.get(row.vendor_order_table_id) ?? 0) + Number(row.commission),
    );
  }

  return {
    items: rows.map((row) => ({
      vendorOrderId: row.id,
      orderId: row.order_id,
      customer: customerByOrder.get(row.order_id) ?? "",
      // The old screen prints «أوامر مفقودة» when a status id names no row.
      statusName: names.get(row.order_status_id) ?? (row.order_status_id === 0 ? "أوامر مفقودة" : ""),
      adminStatus: names.get(orderStatusById.get(row.order_id) ?? 0) ?? "أوامر مفقودة",
      seen: row.seen === 0,
      commission: commissionByVendorOrder.get(row.id) ?? 0,
      total: toNumber(row.total_price),
      shipping: toNumber(row.shipping),
      createdAt: row.created_at.toISOString(),
      updatedAt: row.updated_at.toISOString(),
    })),
    total,
    totals,
    statuses: statuses
      .map((status) => ({ id: status.order_status_id, name: status.name }))
      .sort((a, b) => a.id - b.id),
  };
}

export type SellerPaymentRow = {
  id: number;
  transactionId: string;
  amount: number;
  paymentMode: string;
  status: string;
  createdAt: string;
};

/**
 * What the store has paid this seller.
 *
 * The old panel has no withdrawal request at all: the admin records a payment
 * in oc_purpletree_vendor_payments and the seller only reads the list. The
 * list defaults to the last thirty days, exactly like the old screen, and the
 * dates are inclusive days.
 */
export async function listSellerPayments(
  sellerId: number,
  params: { from?: string; to?: string; page?: number; perPage?: number },
): Promise<{ items: SellerPaymentRow[]; total: number; from: string; to: string }> {
  const perPage = Math.min(100, Math.max(10, Math.trunc(params.perPage ?? 20)));
  const page = Math.max(1, Math.trunc(params.page ?? 1));

  const today = new Date();
  const day = (date: Date) => date.toISOString().slice(0, 10);
  const defaultFrom = new Date(today.getTime() - 30 * 24 * 60 * 60 * 1000);
  const from = params.from?.trim() || day(defaultFrom);
  const to = params.to?.trim() || day(today);

  const where: Prisma.PurpletreeVendorPaymentsWhereInput = {
    seller_id: sellerId,
    created_at: {
      gte: new Date(`${from}T00:00:00`),
      lte: new Date(`${to}T23:59:59`),
    },
  };

  const [rows, total] = await db.$transaction([
    db.purpletreeVendorPayments.findMany({
      where,
      orderBy: { id: "desc" },
      skip: (page - 1) * perPage,
      take: perPage,
      select: {
        id: true,
        transaction_id: true,
        amount: true,
        payment_mode: true,
        status: true,
        created_at: true,
      },
    }),
    db.purpletreeVendorPayments.count({ where }),
  ]);

  return {
    items: rows.map((row) => ({
      id: row.id,
      transactionId: row.transaction_id,
      amount: toNumber(row.amount),
      paymentMode: row.payment_mode,
      status: row.status,
      createdAt: row.created_at.toISOString(),
    })),
    total,
    from,
    to,
  };
}

export type NewSellerAccount = {
  firstname: string;
  lastname: string;
  email: string;
  telephone: string;
  passwordHash: string;
  salt: string;
  languageId: number;
  storeName: string;
  storePhone: string;
  storeAddress: string;
  storeCity: string;
  storeCountry: number;
  storeState: number;
  storeZipcode: string;
  bankDetails: string;
  storeTin?: string;
  sellerPaypal?: string;
  storeLogo?: string;
  storeBanner?: string;
};

/** The customer group the old store puts sellers in, by name, not by id. */
export async function sellerGroupId(languageId: number): Promise<number> {
  const group = await db.customerGroupDescription.findFirst({
    where: { name: { contains: "shopkeeper" }, language_id: languageId },
    select: { customer_group_id: true },
  });
  if (group) return group.customer_group_id;

  // The old store names the group in its own language row; when that row is
  // missing, the first group is the store's default and is what OpenCart uses.
  const fallback = await db.customerGroup.findFirst({
    orderBy: { customer_group_id: "asc" },
    select: { customer_group_id: true },
  });
  return fallback?.customer_group_id ?? 1;
}

/**
 * A seller account, the way the old registration ends.
 *
 * It creates the customer the storefront already understands and one shop row
 * that starts unpublished, exactly as PurpleTree leaves a new seller: the admin
 * publishes the shop once the application is reviewed.
 */
export async function createSellerAccount(
  input: NewSellerAccount,
  groupId: number,
): Promise<{ sellerId: number; storeId: number }> {
  return db.$transaction(async (tx) => {
    const customer = await tx.customer.create({
      data: {
        customer_group_id: groupId,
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

    const now = new Date();
    const store = await tx.purpletreeVendorStores.create({
      data: {
        seller_id: customer.customer_id,
        store_name: input.storeName,
        store_logo: input.storeLogo ?? "",
        store_email: input.email,
        store_phone: input.storePhone,
        store_banner: input.storeBanner ?? "",
        document: "",
        store_description: "",
        store_address: input.storeAddress,
        store_city: input.storeCity,
        store_country: input.storeCountry,
        store_state: input.storeState,
        store_zipcode: input.storeZipcode,
        store_area: "",
        store_shipping_policy: "",
        store_return_policy: "",
        store_meta_keywords: "",
        store_meta_descriptions: "",
        store_bank_details: input.bankDetails,
        store_tin: input.storeTin ?? "",
        store_shipping_type: "",
        store_shipping_order_type: "",
        store_live_chat_enable: false,
        store_live_chat_code: "",
        // A new shop waits for the admin, like PurpleTree's own registration.
        store_status: false,
        is_removed: false,
        store_created_at: now,
        store_updated_at: now,
        seller_paypal_id: input.sellerPaypal ?? "",
        store_image: "",
        store_video: "",
        google_map: "",
        google_map_link: "",
        store_timings: "",
        multi_store_id: "0",
        vacation: false,
        sort_order: 0,
      },
      select: { id: true },
    });

    return { sellerId: customer.customer_id, storeId: store.id };
  });
}

/** Countries and their zones, for the registration form. */
export async function registrationOptions(countryId?: number): Promise<{
  countries: { id: number; name: string }[];
  zones: { id: number; name: string }[];
}> {
  const [countries, zones] = await Promise.all([
    db.country.findMany({
      where: { status: true },
      orderBy: { name: "asc" },
      select: { country_id: true, name: true },
    }),
    countryId === undefined
      ? Promise.resolve([])
      : db.zone.findMany({
          where: { country_id: countryId, status: true },
          orderBy: { name: "asc" },
          select: { zone_id: true, name: true },
        }),
  ]);

  return {
    countries: countries.map((row) => ({ id: row.country_id, name: row.name })),
    zones: zones.map((row) => ({ id: row.zone_id, name: row.name })),
  };
}

export type SellerCommissionRow = {
  id: number;
  orderId: number;
  productId: number;
  productName: string;
  productPrice: number;
  commission: number;
  percent: number;
  fixed: number;
  status: string;
  createdAt: string;
};

/**
 * The commission the store took on this seller's lines.
 *
 * PurpleTree writes one row per order line in oc_purpletree_vendor_commissions,
 * with the rate it applied, so the screen reports what the data says rather
 * than a rate of our own.
 */
export async function listSellerCommissions(
  sellerId: number,
  params: { languageId: number; page?: number; perPage?: number; from?: string; to?: string },
): Promise<{ items: SellerCommissionRow[]; total: number; totalCommission: number }> {
  const perPage = Math.min(100, Math.max(10, Math.trunc(params.perPage ?? 25)));
  const page = Math.max(1, Math.trunc(params.page ?? 1));
  // The old commissions screen narrows by creation date (commission_list.twig,
  // filter_date_from / filter_date_to).
  const range = dateRange(params.from, params.to);
  const where = { seller_id: sellerId, ...(range ? { created_at: range } : {}) };

  const [rows, total, sum] = await Promise.all([
    db.purpletreeVendorCommissions.findMany({
      where,
      orderBy: { id: "desc" },
      skip: (page - 1) * perPage,
      take: perPage,
      select: {
        id: true,
        order_id: true,
        product_id: true,
        commission: true,
        commission_percent: true,
        commission_fixed: true,
        status: true,
        created_at: true,
        product: {
          select: {
            productDescriptions: {
              where: { language_id: params.languageId },
              select: { name: true },
              take: 1,
            },
          },
        },
      },
    }),
    db.purpletreeVendorCommissions.count({ where }),
    db.purpletreeVendorCommissions.aggregate({
      where,
      _sum: { commission: true },
    }),
  ]);

  // The price the product sold for on that order, which is what the old screen prints.
  const orderIds = [...new Set(rows.map((row) => row.order_id))];
  const soldRows = orderIds.length
    ? await db.orderProduct.findMany({
        where: { order_id: { in: orderIds } },
        select: { order_id: true, product_id: true, price: true },
      })
    : [];
  const priceByPair = new Map<string, number>();
  for (const sold of soldRows) priceByPair.set(`${sold.order_id}:${sold.product_id}`, Number(sold.price));

  return {
    items: rows.map((row) => ({
      id: row.id,
      orderId: row.order_id,
      productId: row.product_id,
      productName: row.product.productDescriptions[0]?.name ?? "",
      productPrice: priceByPair.get(`${row.order_id}:${row.product_id}`) ?? 0,
      commission: toNumber(row.commission),
      percent: toNumber(row.commission_percent),
      fixed: row.commission_fixed,
      status: row.status,
      createdAt: row.created_at.toISOString(),
    })),
    total,
    totalCommission: toNumber(sum._sum.commission ?? 0),
  };
}

export type InvoiceResult = {
  invoiceId: number;
  lines: number;
  totalAmount: number;
  totalCommission: number;
  totalPayAmount: number;
};

/**
 * Turns a seller's unbilled commission into one invoice, the way the old
 * dashboard's "generate" button does it: one row in the invoice table, one row
 * per commission line in its items, and the lines marked as invoiced.
 */
export async function createCommissionInvoice(
  sellerId: number,
  params: { from?: string; to?: string },
): Promise<InvoiceResult> {
  const from = params.from?.trim() || "1970-01-01";
  const to = params.to?.trim() || "2999-12-31";

  return db.$transaction(async (tx) => {
    const lines = await tx.purpletreeVendorCommissions.findMany({
      where: {
        seller_id: sellerId,
        invoice_status: 0,
        created_at: { gte: new Date(`${from}T00:00:00`), lte: new Date(`${to}T23:59:59`) },
      },
      orderBy: { id: "asc" },
      select: {
        id: true,
        order_id: true,
        product_id: true,
        commission: true,
        commission_fixed: true,
        commission_percent: true,
        commission_shipping: true,
        vendor_order_table_id: true,
      },
    });

    if (lines.length === 0) {
      return { invoiceId: 0, lines: 0, totalAmount: 0, totalCommission: 0, totalPayAmount: 0 };
    }

    // The amount the customer paid for these lines, from the seller's own order
    // rows; a line whose order row is gone still invoices its commission.
    const orderLines = await tx.purpletreeVendorOrders.findMany({
      where: { id: { in: lines.map((line) => line.vendor_order_table_id) } },
      select: { id: true, total_price: true },
    });
    const orderTotals = new Map(orderLines.map((row) => [row.id, toNumber(row.total_price)]));

    let totalAmount = 0;
    let totalCommission = 0;
    for (const line of lines) {
      totalAmount += orderTotals.get(line.vendor_order_table_id) ?? 0;
      totalCommission += toNumber(line.commission);
    }

    const invoice = await tx.purpletreeVendorCommissionInvoice.create({
      data: {
        total_amount: totalAmount,
        total_commission: totalCommission,
        total_pay_amount: totalAmount - totalCommission,
        seller_coupon_amount: 0,
        created_at: new Date(),
      },
      select: { id: true },
    });

    await tx.purpletreeVendorCommissionInvoiceItems.createMany({
      data: lines.map((line) => ({
        commission_id: line.id,
        link_id: invoice.id,
        order_id: line.order_id,
        product_id: line.product_id,
        seller_id: sellerId,
        commission_fixed: line.commission_fixed,
        commission_percent: line.commission_percent,
        commission_shipping: line.commission_shipping,
        total_commission: toNumber(line.commission),
      })),
    });

    await tx.purpletreeVendorCommissions.updateMany({
      where: { id: { in: lines.map((line) => line.id) } },
      data: { invoice_status: 1, updated_at: new Date() },
    });

    return {
      invoiceId: invoice.id,
      lines: lines.length,
      totalAmount,
      totalCommission,
      totalPayAmount: totalAmount - totalCommission,
    };
  });
}

export type NewSellerProduct = {
  name: string;
  description: string;
  model: string;
  sku: string;
  price: number;
  quantity: number;
  categoryIds: number[];
  /** تبويب SEO: the meta fields the old seller form writes per language. */
  metaTitle?: string;
  metaDescription?: string;
  metaKeyword?: string;
  /** نقاط المكافآت: points the buyer earns for this product. */
  rewardPoints?: number;
};

/**
 * A product a seller adds, written the way the old dashboard writes one: the
 * product row, its description in the store's language, its store and category
 * links, and the PurpleTree row that makes the seller its owner. It starts
 * unapproved, so the admin's approval is what puts it in the storefront.
 */
export async function createSellerProduct(
  sellerId: number,
  input: NewSellerProduct,
  languageId: number,
): Promise<{ productId: number }> {
  return db.$transaction(async (tx) => {
    const now = new Date();
    const product = await tx.product.create({
      data: {
        model: input.model,
        sku: input.sku,
        upc: "",
        ean: "",
        jan: "",
        isbn: "",
        mpn: "",
        location: "",
        maximum: "",
        auto_generate_seo: "",
        cost: "",
        qoyod_product_id: "",
        vendor_id: 0,
        quantity: input.quantity,
        stock_status_id: 0,
        image: null,
        manufacturer_id: 0,
        shipping: true,
        price: input.price,
        points: 0,
        tax_class_id: 0,
        date_available: now,
        weight: 0,
        weight_class_id: 0,
        length: 0,
        width: 0,
        height: 0,
        length_class_id: 0,
        subtract: true,
        minimum: 1,
        sort_order: 0,
        status: false,
        viewed: 0,
        date_added: now,
        date_modified: now,
      },
      select: { product_id: true },
    });

    await tx.productDescription.create({
      data: {
        product_id: product.product_id,
        language_id: languageId,
        name: input.name,
        description: input.description,
        tag: "",
        meta_title: input.metaTitle?.trim() || input.name,
        meta_description: input.metaDescription?.trim() ?? "",
        meta_keyword: input.metaKeyword?.trim() ?? "",
      },
    });

    if ((input.rewardPoints ?? 0) > 0) {
      await tx.productReward.create({
        data: { product_id: product.product_id, customer_group_id: 1, points: Math.trunc(input.rewardPoints ?? 0) },
      });
    }

    await tx.productToStore.create({
      data: { product_id: product.product_id, store_id: 0 },
    });

    if (input.categoryIds.length > 0) {
      await tx.productToCategory.createMany({
        data: input.categoryIds.map((categoryId) => ({
          product_id: product.product_id,
          category_id: categoryId,
        })),
      });
    }

    await tx.purpletreeVendorProducts.create({
      data: {
        seller_id: sellerId,
        product_id: product.product_id,
        is_featured: 0,
        is_category_featured: 0,
        delivery_address: "",
        deliveraddresslat: "",
        is_approved: false,
        created_at: now,
        updated_at: now,
        vacation: false,
      },
    });

    return { productId: product.product_id };
  });
}

export type SellerSummary = {
  totalSales: number;
  paymentsReceived: number;
  pendingPayments: number;
  totalCommission: number;
  latestOrders: {
    orderId: number;
    customer: string;
    statusName: string;
    adminStatusName: string;
    commission: number;
    total: number;
    dateAdded: string;
    dateModified: string;
  }[];
  latestCommissions: {
    orderId: number;
    productName: string;
    productPrice: number;
    commission: number;
    createdAt: string;
  }[];
  latestSettlements: {
    transactionId: string;
    amount: number;
    paymentMode: string;
    status: string;
    createdAt: string;
  }[];
};

/**
 * The seller's summary, the way the old panel's Summary screen reads it.
 *
 * Four totals and the last five rows of each list. The old screen calls the
 * seller's own status "Status" and the store's order status "Admin Status", so
 * the same two are shown here; a payment counts as received when its status
 * says paid and as pending otherwise.
 */
export async function getSellerSummary(sellerId: number, languageId: number): Promise<SellerSummary> {
  const [sales, commission, payments, orders, commissions, settlements, statuses] = await Promise.all([
    db.purpletreeVendorOrders.aggregate({ where: { seller_id: sellerId }, _sum: { total_price: true } }),
    db.purpletreeVendorCommissions.aggregate({ where: { seller_id: sellerId }, _sum: { commission: true } }),
    db.purpletreeVendorPayments.findMany({ where: { seller_id: sellerId }, select: { amount: true, status: true } }),
    db.purpletreeVendorOrders.findMany({
      where: { seller_id: sellerId },
      orderBy: { created_at: "desc" },
      take: 5,
      select: {
        order_id: true,
        order_status_id: true,
        total_price: true,
        created_at: true,
        updated_at: true,
        order: { select: { firstname: true, lastname: true, order_status_id: true } },
      },
    }),
    db.purpletreeVendorCommissions.findMany({
      where: { seller_id: sellerId },
      orderBy: { id: "desc" },
      take: 5,
      select: {
        order_id: true,
        commission: true,
        created_at: true,
        product: {
          select: {
            price: true,
            productDescriptions: { where: { language_id: languageId }, select: { name: true }, take: 1 },
          },
        },
      },
    }),
    db.purpletreeVendorPayments.findMany({
      where: { seller_id: sellerId },
      orderBy: { created_at: "desc" },
      take: 5,
      select: { transaction_id: true, amount: true, payment_mode: true, status: true, created_at: true },
    }),
    db.orderStatus.findMany({ where: { language_id: languageId }, select: { order_status_id: true, name: true } }),
  ]);

  const statusName = new Map(statuses.map((row) => [row.order_status_id, row.name]));
  const received = payments
    .filter((row) => row.status.trim().toLowerCase() === "paid")
    .reduce((sum, row) => sum + toNumber(row.amount), 0);
  const pending = payments
    .filter((row) => row.status.trim().toLowerCase() !== "paid")
    .reduce((sum, row) => sum + toNumber(row.amount), 0);

  // A commission line has no status of its own in the summary: the old screen
  // shows the commission recorded for that order line, so the order's own
  // commission is the sum of the seller's lines for it.
  const commissionByOrder = new Map<number, number>();
  for (const row of orders) commissionByOrder.set(row.order_id, 0);
  const lines = await db.purpletreeVendorCommissions.findMany({
    where: { seller_id: sellerId, order_id: { in: [...commissionByOrder.keys()] } },
    select: { order_id: true, commission: true },
  });
  for (const line of lines) {
    commissionByOrder.set(line.order_id, (commissionByOrder.get(line.order_id) ?? 0) + toNumber(line.commission));
  }

  return {
    totalSales: toNumber(sales._sum.total_price ?? 0),
    paymentsReceived: received,
    pendingPayments: pending,
    totalCommission: toNumber(commission._sum.commission ?? 0),
    // A carried-over row can point at an order that no longer exists (41 of them); the old
    // summary joins on the order, so such a row is not one of the seller's latest orders.
    latestOrders: orders.flatMap((row) => {
      if (!row.order) return [];
      return [
        {
          orderId: row.order_id,
          customer: `${row.order.firstname} ${row.order.lastname}`.trim(),
          statusName: statusName.get(row.order_status_id) ?? "",
          adminStatusName: statusName.get(row.order.order_status_id) ?? "",
          commission: commissionByOrder.get(row.order_id) ?? 0,
          total: toNumber(row.total_price),
          dateAdded: row.created_at.toISOString(),
          dateModified: row.updated_at.toISOString(),
        },
      ];
    }),
    latestCommissions: commissions.map((row) => ({
      orderId: row.order_id,
      productName: row.product.productDescriptions[0]?.name ?? "",
      productPrice: toNumber(row.product.price),
      commission: toNumber(row.commission),
      createdAt: row.created_at.toISOString(),
    })),
    latestSettlements: settlements.map((row) => ({
      transactionId: row.transaction_id,
      amount: toNumber(row.amount),
      paymentMode: row.payment_mode,
      status: row.status,
      createdAt: row.created_at.toISOString(),
    })),
  };
}

/** The old stores list approves or disables a whole selection in one go. */
export async function setVendorsStatus(storeIds: number[], status: boolean): Promise<number> {
  const ids = [...new Set(storeIds.filter((id) => Number.isInteger(id) && id > 0))];
  if (ids.length === 0) return 0;
  const result = await db.purpletreeVendorStores.updateMany({
    where: { id: { in: ids } },
    data: { store_status: status },
  });
  return result.count;
}

export type AdminSellerRow = {
  sellerId: number;
  name: string;
  email: string;
  status: boolean;
  store: string;
  dateAdded: string;
};

/**
 * The old «البائع» screen. A seller is a customer row plus a shop row; the shop
 * is what makes them a seller here, so the list is built from the shops and the
 * seller's name, email and status come from the customer behind each one.
 */
export async function listAdminSellers(params: {
  q?: string;
  status?: boolean;
  subscribed?: boolean;
  page?: number;
  perPage?: number;
}): Promise<{ items: AdminSellerRow[]; total: number }> {
  const perPage = Math.min(100, Math.max(10, Math.trunc(params.perPage ?? 20)));
  const page = Math.max(1, Math.trunc(params.page ?? 1));
  const search = params.q?.trim();

  // حالة الاشتراك: the old list filters on whether the shop has a live subscription at all, which lives on
  // oc_purpletree_vendor_seller_plan, so the filter is a set of seller ids rather than a column on the store.
  let subscribedIds: number[] | null = null;
  if (params.subscribed !== undefined) {
    const plans = await db.purpletreeVendorSellerPlan.findMany({
      where: params.subscribed ? { status: 1 } : { status: { not: 1 } },
      select: { seller_id: true },
    });
    subscribedIds = [...new Set(plans.map((row) => row.seller_id))];
  }

  const where = {
    ...(params.status === undefined ? {} : { store_status: params.status }),
    ...(subscribedIds === null ? {} : { seller_id: params.subscribed ? { in: subscribedIds } : { notIn: subscribedIds } }),
    ...(search
      ? {
          OR: [
            { store_name: { contains: search } },
            { store_email: { contains: search } },
            // The relation on this model is `seller`, not `customer`: a seller is a customer record, but the
            // field is named after what it is on this table. Prisma refused the wrong name, so every search on
            // البائعون failed while the unfiltered list worked.
            {
              seller: {
                OR: [
                  { firstname: { contains: search } },
                  { lastname: { contains: search } },
                  { email: { contains: search } },
                ],
              },
            },
          ],
        }
      : {}),
  };

  const [rows, total] = await db.$transaction([
    db.purpletreeVendorStores.findMany({
      where,
      orderBy: { store_created_at: "desc" },
      skip: (page - 1) * perPage,
      take: perPage,
      select: {
        id: true,
        seller_id: true,
        store_name: true,
        store_status: true,
        store_created_at: true,
      },
    }),
    db.purpletreeVendorStores.count({ where }),
  ]);

  const sellerIds = [...new Set(rows.map((row) => row.seller_id))];
  const owners = sellerIds.length
    ? await db.customer.findMany({
        where: { customer_id: { in: sellerIds } },
        select: { customer_id: true, firstname: true, lastname: true, email: true, status: true, date_added: true },
      })
    : [];
  const ownerById = new Map(owners.map((owner) => [owner.customer_id, owner]));

  return {
    items: rows.map((row) => {
      const owner = ownerById.get(row.seller_id);
      return {
        sellerId: row.seller_id,
        name: owner ? `${owner.firstname} ${owner.lastname}`.trim() : "",
        email: owner?.email ?? "",
        status: row.store_status && (owner?.status ?? true),
        store: row.store_name ?? "",
        dateAdded: (owner?.date_added ?? row.store_created_at).toISOString(),
      };
    }),
    total,
  };
}

export type AdminCommissionRow = {
  id: number;
  orderId: number;
  productName: string;
  productPrice: number;
  storeName: string;
  percent: number;
  fixed: number;
  shipping: number;
  commission: number;
  createdAt: string;
};

/**
 * العمولات: what the store earns on each seller order line.
 *
 * PurpleTree keeps one row per order line in oc_purpletree_vendor_commissions,
 * with the percentage, the fixed part and the shipping commission beside the
 * final figure. The old screen filters by shop and by a date range.
 */
export async function listAdminCommissions(params: {
  storeId?: number;
  from?: string;
  to?: string;
  languageId: number;
}): Promise<AdminCommissionRow[]> {
  const rows = await db.purpletreeVendorCommissions.findMany({
    where: {
      ...(params.storeId === undefined ? {} : { seller_id: params.storeId }),
      ...(params.from || params.to
        ? {
            created_at: {
              ...(params.from ? { gte: new Date(params.from + "T00:00:00") } : {}),
              ...(params.to ? { lte: new Date(params.to + "T23:59:59") } : {}),
            },
          }
        : {}),
    },
    orderBy: { id: "desc" },
    take: 200,
    select: {
      id: true,
      order_id: true,
      product_id: true,
      seller_id: true,
      commission_fixed: true,
      commission_percent: true,
      commission_shipping: true,
      commission: true,
      created_at: true,
    },
  });

  const productIds = [...new Set(rows.map((row) => row.product_id))];
  const sellerIds = [...new Set(rows.map((row) => row.seller_id))];
  const [names, stores, prices] = await Promise.all([
    productIds.length
      ? db.productDescription.findMany({
          where: { product_id: { in: productIds }, language_id: params.languageId },
          select: { product_id: true, name: true },
        })
      : [],
    sellerIds.length
      ? db.purpletreeVendorStores.findMany({
          where: { seller_id: { in: sellerIds } },
          select: { seller_id: true, store_name: true },
        })
      : [],
    productIds.length
      ? db.product.findMany({ where: { product_id: { in: productIds } }, select: { product_id: true, price: true } })
      : [],
  ]);
  const nameById = new Map(names.map((row) => [row.product_id, row.name]));
  const storeById = new Map(stores.map((row) => [row.seller_id, row.store_name]));
  const priceById = new Map(prices.map((row) => [row.product_id, Number(row.price)]));

  return rows.map((row) => ({
    id: row.id,
    orderId: row.order_id,
    productName: nameById.get(row.product_id) ?? "منتج " + row.product_id,
    productPrice: priceById.get(row.product_id) ?? 0,
    storeName: storeById.get(row.seller_id) ?? "",
    percent: Number(row.commission_percent),
    fixed: row.commission_fixed,
    shipping: row.commission_shipping,
    commission: Number(row.commission),
    createdAt: row.created_at.toISOString(),
  }));
}

export type AdminCommissionInvoiceRow = {
  id: number;
  storeName: string;
  totalAmount: number;
  totalCommission: number;
  totalPayAmount: number;
  createdAt: string;
};

/**
 * فواتير العمولات: one invoice per seller, with the seller read back from the
 * invoice's own line items because the invoice header does not carry it.
 */
export async function listAdminCommissionInvoices(params: {
  storeId?: number;
  from?: string;
  to?: string;
}): Promise<AdminCommissionInvoiceRow[]> {
  const invoices = await db.purpletreeVendorCommissionInvoice.findMany({
    where:
      params.from || params.to
        ? {
            created_at: {
              ...(params.from ? { gte: new Date(params.from + "T00:00:00") } : {}),
              ...(params.to ? { lte: new Date(params.to + "T23:59:59") } : {}),
            },
          }
        : {},
    orderBy: { id: "desc" },
    take: 200,
    select: { id: true, total_amount: true, total_commission: true, total_pay_amount: true, created_at: true },
  });
  if (invoices.length === 0) return [];

  const ids = invoices.map((row) => row.id);
  const items = await db.purpletreeVendorCommissionInvoiceItems.findMany({
    where: { link_id: { in: ids } },
    select: { link_id: true, seller_id: true },
  });
  const sellerByInvoice = new Map<number, number>();
  for (const item of items) {
    if (!sellerByInvoice.has(item.link_id)) sellerByInvoice.set(item.link_id, item.seller_id);
  }
  const sellerIds = [...new Set([...sellerByInvoice.values()])];
  const stores = sellerIds.length
    ? await db.purpletreeVendorStores.findMany({
        where: { seller_id: { in: sellerIds } },
        select: { seller_id: true, store_name: true },
      })
    : [];
  const storeById = new Map(stores.map((row) => [row.seller_id, row.store_name]));

  return invoices
    .map((row) => {
      const sellerId = sellerByInvoice.get(row.id);
      return {
        id: row.id,
        sellerId,
        storeName: sellerId === undefined ? "" : storeById.get(sellerId) ?? "",
        totalAmount: Number(row.total_amount),
        totalCommission: Number(row.total_commission),
        totalPayAmount: Number(row.total_pay_amount),
        createdAt: row.created_at.toISOString(),
      };
    })
    .filter((row) => params.storeId === undefined || row.sellerId === params.storeId)
    .map(({ sellerId: _sellerId, ...rest }) => rest);
}

export type AdminCommissionInvoiceLine = {
  orderId: number;
  productName: string;
  quantity: number;
  priceTotal: number;
  commissionPercent: number;
  commissionFixed: number;
  totalCommission: number;
};

export type AdminCommissionInvoiceDetail = {
  id: number;
  createdAt: string;
  totalAmount: number;
  totalCommission: number;
  totalPayAmount: number;
  sellerCouponAmount: number;
  currency: { code: string; symbolLeft: string; symbolRight: string; decimals: number };
  store: { name: string; address: string; telephone: string; email: string; url: string };
  seller: {
    storeName: string;
    address: string;
    city: string;
    country: string;
    zip: string;
    phone: string;
    email: string;
  } | null;
  lines: AdminCommissionInvoiceLine[];
  totals: { shippingCommission: number; commission: number; coupon: number };
  /** حالة السداد from the settlement history, blank when the invoice has no settlement row. */
  paymentStatus: string;
};

/**
 * فاتورة عمولات واحدة, the old commissioninvoice/view screen's data: the store's own
 * address block against the seller's, the invoiced order lines with their product,
 * quantity, line total and commission, and the three totals the old footer prints
 * (shipping commission, total commission, and the seller coupon only when it is not
 * zero).
 */
export async function getAdminCommissionInvoice(id: number): Promise<AdminCommissionInvoiceDetail> {
  const invoice = await db.purpletreeVendorCommissionInvoice.findUnique({ where: { id } });
  if (!invoice) throw new NotFoundException("الفاتورة غير موجودة.");

  const items = await db.purpletreeVendorCommissionInvoiceItems.findMany({
    where: { link_id: id },
    orderBy: { id: "asc" },
    select: {
      commission_id: true,
      order_id: true,
      product_id: true,
      seller_id: true,
      commission_fixed: true,
      commission_percent: true,
      commission_shipping: true,
      total_commission: true,
    },
  });

  const sellerId = items[0]?.seller_id;
  const orderId = items[0]?.order_id;

  const commissions = items.length
    ? await db.purpletreeVendorCommissions.findMany({
        where: { id: { in: items.map((row) => row.commission_id) } },
        select: { id: true, vendor_order_table_id: true },
      })
    : [];
  const vendorOrderIdByCommission = new Map(commissions.map((row) => [row.id, row.vendor_order_table_id]));

  const vendorOrders = vendorOrderIdByCommission.size
    ? await db.purpletreeVendorOrders.findMany({
        where: { id: { in: [...vendorOrderIdByCommission.values()] } },
        select: { id: true, quantity: true, unit_price: true, total_price: true },
      })
    : [];
  const vendorOrderById = new Map(vendorOrders.map((row) => [row.id, row]));

  const productIds = [...new Set(items.map((row) => row.product_id))];
  const names = productIds.length
    ? await db.productDescription.findMany({
        where: { product_id: { in: productIds }, language_id: 1 },
        select: { product_id: true, name: true },
      })
    : [];
  const nameByProduct = new Map(names.map((row) => [row.product_id, row.name]));

  const [sellerRow, order, settings] = await Promise.all([
    sellerId === undefined
      ? Promise.resolve(null)
      : db.purpletreeVendorStores.findFirst({
          where: { seller_id: sellerId },
          select: {
            store_name: true,
            store_address: true,
            store_city: true,
            store_country: true,
            store_zipcode: true,
            store_phone: true,
            store_email: true,
          },
        }),
    orderId === undefined
      ? Promise.resolve(null)
      : db.order.findUnique({ where: { order_id: orderId }, select: { store_name: true, store_url: true } }),
    db.setting.findMany({
      where: { store_id: 0, key: { in: ["config_address", "config_email", "config_telephone", "config_currency", "config_name"] } },
      select: { key: true, value: true },
    }),
  ]);

  const setting = new Map(settings.map((row) => [row.key, row.value]));
  const currencyCode = setting.get("config_currency") || "OMR";
  const currencyRow = await db.currency.findFirst({ where: { code: currencyCode } });

  const settled = await db.$queryRaw<{ status: string }[]>`
    SELECT l.status AS status
    FROM oc_purpletree_vendor_payment_settlement_history h
    LEFT JOIN oc_purpletree_vendor_plan_invoice_status_l l
      ON l.status_id = h.status_id AND l.language_id = 1
    WHERE h.invoice_id = ${id}
    ORDER BY h.id DESC
    LIMIT 1
  `;

  const country =
    sellerRow && sellerRow.store_country
      ? await db.country.findFirst({ where: { country_id: sellerRow.store_country }, select: { name: true } })
      : null;

  const lines: AdminCommissionInvoiceLine[] = items.map((item) => {
    const vendorOrderId = vendorOrderIdByCommission.get(item.commission_id);
    const vendorOrder = vendorOrderId === undefined ? undefined : vendorOrderById.get(vendorOrderId);
    return {
      orderId: item.order_id,
      productName: nameByProduct.get(item.product_id) ?? `منتج ${item.product_id}`,
      quantity: vendorOrder?.quantity ?? 0,
      priceTotal: Number(vendorOrder?.total_price ?? 0),
      commissionPercent: Number(item.commission_percent),
      commissionFixed: Number(item.commission_fixed),
      totalCommission: Number(item.total_commission),
    };
  });

  return {
    id: invoice.id,
    createdAt: invoice.created_at.toISOString(),
    totalAmount: Number(invoice.total_amount),
    totalCommission: Number(invoice.total_commission),
    totalPayAmount: Number(invoice.total_pay_amount),
    sellerCouponAmount: Number(invoice.seller_coupon_amount),
    currency: {
      code: currencyCode,
      symbolLeft: currencyRow?.symbol_left ?? "",
      symbolRight: currencyRow?.symbol_right ?? "",
      decimals: Number(currencyRow?.decimal_place ?? 3),
    },
    store: {
      name: order?.store_name || setting.get("config_name") || "يتي",
      address: setting.get("config_address") ?? "",
      telephone: setting.get("config_telephone") ?? "",
      email: setting.get("config_email") ?? "",
      url: order?.store_url ?? "",
    },
    seller: sellerRow
      ? {
          storeName: sellerRow.store_name,
          address: sellerRow.store_address,
          city: sellerRow.store_city,
          country: country?.name ?? "",
          zip: sellerRow.store_zipcode,
          phone: sellerRow.store_phone,
          email: sellerRow.store_email,
        }
      : null,
    lines,
    totals: {
      shippingCommission: items.reduce((sum, row) => sum + Number(row.commission_shipping), 0),
      commission: Number(invoice.total_commission),
      coupon: Number(invoice.seller_coupon_amount),
    },
    paymentStatus: settled[0]?.status ?? "",
  };
}

export type AdminCategoryCommissionRow = {
  id: number;
  categoryId: number;
  categoryName: string;
  percent: number;
  fixed: number;
  sellerGroup: number;
};

/** عمولة الأقسام: the commission rate the store takes per category. */
export async function listAdminCategoryCommissions(languageId: number): Promise<AdminCategoryCommissionRow[]> {
  const rows = await db.purpletreeVendorCategoriesCommission.findMany({
    orderBy: { id: "desc" },
    select: { id: true, category_id: true, commission: true, commison_fixed: true, seller_group: true },
  });
  const ids = [...new Set(rows.map((row) => row.category_id))];
  const names = ids.length
    ? await db.categoryDescription.findMany({
        where: { category_id: { in: ids }, language_id: languageId },
        select: { category_id: true, name: true },
      })
    : [];
  const nameById = new Map(names.map((row) => [row.category_id, row.name]));
  return rows.map((row) => ({
    id: row.id,
    categoryId: row.category_id,
    categoryName: nameById.get(row.category_id) ?? "قسم " + row.category_id,
    percent: Number(row.commission),
    fixed: row.commison_fixed ?? 0,
    sellerGroup: row.seller_group,
  }));
}

export async function setCategoryCommission(input: {
  categoryId: number;
  percent: number;
  fixed: number;
  sellerGroup: number;
}): Promise<number> {
  const existing = await db.purpletreeVendorCategoriesCommission.findFirst({
    where: { category_id: input.categoryId },
    select: { id: true },
  });
  if (existing) {
    await db.purpletreeVendorCategoriesCommission.update({
      where: { id: existing.id },
      data: { commission: input.percent, commison_fixed: input.fixed, seller_group: input.sellerGroup },
    });
    return existing.id;
  }
  const created = await db.purpletreeVendorCategoriesCommission.create({
    data: { category_id: input.categoryId, commission: input.percent, commison_fixed: input.fixed, seller_group: input.sellerGroup },
    select: { id: true },
  });
  return created.id;
}

export type AdminPlanRow = {
  planId: number;
  name: string;
  status: number;
  productLimit: number;
  validity: number;
  price: number;
};

/** خطط الاشتراك: the plans a seller can subscribe to. */
export async function listAdminPlans(languageId: number): Promise<AdminPlanRow[]> {
  const plans = await db.purpletreeVendorPlan.findMany({
    orderBy: { plan_id: "desc" },
    select: {
      plan_id: true,
      no_of_product: true,
      validity: true,
      status: true,
      subscription_price: true,
      purpletreeVendorPlanDescriptions: { select: { plan_name: true, language_id: true } },
    },
  });
  return plans.map((plan) => {
    const descriptions = plan.purpletreeVendorPlanDescriptions;
    const description = descriptions.find((entry) => entry.language_id === languageId) ?? descriptions[0];
    return {
      planId: plan.plan_id,
      name: description?.plan_name ?? "خطة " + plan.plan_id,
      status: plan.status,
      productLimit: plan.no_of_product,
      validity: plan.validity,
      price: Number(plan.subscription_price),
    };
  });
}

export type AdminPlanInvoiceStatusRow = {
  id: number;
  name: string;
  createdAt: string;
  modifiedAt: string;
};

const asDay = (value: string | null) => (value && !value.startsWith("0000") ? value.slice(0, 10) : "");

/** حالات فواتير الخطط: the plan invoice statuses, name from their language rows. */
export async function listAdminPlanInvoiceStatuses(languageId: number): Promise<AdminPlanInvoiceStatusRow[]> {
  const rows = await db.$queryRaw<
    { status_id: number; status: string | null; created_date: string | null; modified_date: string | null }[]
  >`
    SELECT s.status_id, l.status,
           CAST(s.created_date AS CHAR) AS created_date,
           CAST(s.modified_date AS CHAR) AS modified_date
    FROM oc_purpletree_vendor_plan_invoice_status s
    LEFT JOIN oc_purpletree_vendor_plan_invoice_status_l l
      ON l.status_id = s.status_id AND l.language_id = ${languageId}
    ORDER BY s.status_id ASC
    LIMIT 500
  `;
  return rows.map((row) => ({
    id: row.status_id,
    name: row.status ?? "",
    createdAt: asDay(row.created_date),
    modifiedAt: asDay(row.modified_date),
  }));
}

/** A new status: the row plus its name in this language, as the old screen writes it. */
export async function createPlanInvoiceStatus(name: string, languageId: number): Promise<number> {
  return db.$transaction(async (tx) => {
    await tx.$executeRaw`
      INSERT INTO oc_purpletree_vendor_plan_invoice_status (created_date, modified_date)
      VALUES (NOW(), NOW())
    `;
    const created = await tx.$queryRaw<{ status_id: number }[]>`SELECT LAST_INSERT_ID() AS status_id`;
    const statusId = created[0]?.status_id ?? 0;
    if (!statusId) throw new BadRequestException("تعذّر إنشاء الحالة.");
    await tx.$executeRaw`
      INSERT INTO oc_purpletree_vendor_plan_invoice_status_l (status_id, language_id, status)
      VALUES (${statusId}, ${languageId}, ${name})
    `;
    return statusId;
  });
}

/** The status row and every language row of it, as the old حذف does. */
export async function deletePlanInvoiceStatus(statusId: number): Promise<boolean> {
  const inUse = await db.purpletreeVendorPlanInvoice.count({ where: { status_id: statusId } });
  if (inUse > 0) throw new BadRequestException("الحالة مستخدمة على فاتورة، مش هتتحذف.");
  await db.$transaction(async (tx) => {
    await tx.$executeRaw`DELETE FROM oc_purpletree_vendor_plan_invoice_status_l WHERE status_id = ${statusId}`;
    await tx.$executeRaw`DELETE FROM oc_purpletree_vendor_plan_invoice_status WHERE status_id = ${statusId}`;
  });
  return true;
}

/** Renaming a status touches only its row in the language asked for. */
export async function renamePlanInvoiceStatus(statusId: number, name: string, languageId: number): Promise<boolean> {
  const updated = await db.$executeRaw`
    UPDATE oc_purpletree_vendor_plan_invoice_status_l
    SET status = ${name}
    WHERE status_id = ${statusId} AND language_id = ${languageId}
  `;
  if (Number(updated) > 0) {
    await db.$executeRaw`
      UPDATE oc_purpletree_vendor_plan_invoice_status SET modified_date = NOW() WHERE status_id = ${statusId}
    `;
    return true;
  }
  await db.$executeRaw`
    INSERT INTO oc_purpletree_vendor_plan_invoice_status_l (status_id, language_id, status)
    VALUES (${statusId}, ${languageId}, ${name})
  `;
  return true;
}

/**
 * Turning selected commission rows into commission invoices, the way the old button does it.
 *
 * One invoice per seller for the whole selection: its total is the sum of the order lines, its commission is
 * what the store keeps, and what the seller is paid is the difference. Every selected commission row gets an
 * item line pointing at that invoice, and its invoice_status is set so it cannot be invoiced twice.
 */
/**
 * Whether the store mails sellers about admin messages.
 *
 * The old flow always mailed: the seller compose called sendMailtoSeller() and the send-to-all button
 * looped the same template over every store. Ours keeps the mail but behind one config flag, read from
 * the same settings table the dashboard writes, and off unless the store sets it to "1". The switch is
 * config, not a code change, so nothing reaches a real seller until the store turns it on.
 */
export const SELLER_MAIL_FLAG = "module_purpletree_multivendor_seller_mail_enabled";

export async function sellerMailEnabled(): Promise<boolean> {
  const flag = await db.setting.findFirst({
    where: { store_id: 0, key: SELLER_MAIL_FLAG },
    select: { value: true },
  });
  return (flag?.value ?? "0").trim() === "1";
}

/**
 * The message the old templates carry, in both of the old codes:
 * admin_seller_contact_mail_by_admin (single seller) and admin_seller_contact_by_admin (all sellers)
 * hold the same Arabic text: subject «تلقى رسالة المشرف», body «الرسالة: _POST_MESSAGE_».
 */
export const SELLER_MESSAGE_MAIL = { subject: "تلقى رسالة المشرف" } as const;
export function sellerMessageMailBody(message: string): string {
  return `الرسالة: ${message}`;
}

/**
 * إرسال رسالة, the old sellerenquiries/sendsellermessage compose: the message is stored against
 * the seller with contact_from = 1 (from the store to the seller) and shows in the seller's own
 * رسائل البائع list. The old flow also mailed the seller through the admin_seller_contact_mail_by_admin
 * template; that mail is built here and stays off unless the store enables the flag.
 */
export async function sendSellerMessage(sellerId: number, message: string): Promise<{ id: number }> {
  const text = message.trim();
  if (!text) throw new BadRequestException("اكتب الرسالة الأول.");
  if (text.length > 3000) throw new BadRequestException("الرسالة أطول من ٣٠٠٠ حرف.");
  const seller = await db.customer.findUnique({ where: { customer_id: sellerId }, select: { customer_id: true } });
  if (!seller) throw new BadRequestException("البائع مش موجود.");
  const now = new Date();
  const row = await db.purpletreeVendorEnquiries.create({
    data: { seller_id: sellerId, contact_from: 1, message: text, created_at: now, updated_at: now, seen: 0 },
    select: { id: true },
  });

  // The mail the old flow sends right after storing the message, off unless the store turns it on.
  if (await sellerMailEnabled()) {
    const seller = await db.customer.findUnique({
      where: { customer_id: sellerId },
      select: { email: true },
    });
    if (seller?.email) {
      const { sendMailInBackground } = await import("../common/mail");
      sendMailInBackground({
        to: seller.email,
        subject: SELLER_MESSAGE_MAIL.subject,
        text: sellerMessageMailBody(text),
        about: "seller_message",
      });
    }
  }

  return { id: row.id };
}

/**
 * إرسال رسالة إلى كل البائع, the old list's green button (sendSellerMessage&sendtoall=1).
 *
 * The old code loops every customer that has a store row — oc_purpletree_vendor_stores joined to
 * customer, with no store_status filter — and mails each one the admin_seller_contact_by_admin
 * template. It stores no enquiry row: the message only exists in the mail, which is why the old
 * seller's own رسائل list shows nothing after a send-to-all. Both of those are kept as they are.
 *
 * The mail is behind the same flag as the single-seller message, so this returns how many sellers
 * would receive it and only actually mails when the store has switched the flag on.
 */
export async function sendSellerMessageToAll(message: string): Promise<{ recipients: number; mailed: boolean }> {
  const text = message.trim();
  if (!text) throw new BadRequestException("اكتب الرسالة الأول.");
  if (text.length > 3000) throw new BadRequestException("الرسالة أطول من ٣٠٠٠ حرف.");

  const stores = await db.purpletreeVendorStores.findMany({ select: { seller_id: true } });
  const sellerIds = [...new Set(stores.map((row) => row.seller_id))];
  if (sellerIds.length === 0) return { recipients: 0, mailed: false };
  const sellers = await db.customer.findMany({
    where: { customer_id: { in: sellerIds } },
    select: { customer_id: true, email: true },
  });
  const emails = [...new Set(sellers.map((row) => row.email).filter((email) => Boolean(email)))];
  if (emails.length === 0) return { recipients: 0, mailed: false };
  if (!(await sellerMailEnabled())) return { recipients: emails.length, mailed: false };

  const { sendMailInBackground } = await import("../common/mail");
  for (const email of emails) {
    sendMailInBackground({
      to: email,
      subject: SELLER_MESSAGE_MAIL.subject,
      text: sellerMessageMailBody(text),
      about: "seller_message_all",
    });
  }
  return { recipients: emails.length, mailed: true };
}

export type AdminSellerPlanRow = {
  id: number;
  planName: string;
  status: number;
  newStatus: number;
  invoiceId: number;
  invoiceStatus: string;
  startDate: string | null;
  endDate: string | null;
};

export type AdminSellerPlanView = {
  sellerId: number;
  sellerName: string;
  storeName: string;
  productsUsed: number;
  productsAllowed: number | null;
  currentPlanName: string;
  currentPlanEnds: string | null;
  rows: AdminSellerPlanRow[];
};

/**
 * عرض الاشتراك, the old managesubscriptionplan/viewAllPlan screen for one seller: the
 * plan that seller is on now, how many of its allowed products are used, and every
 * subscription row the shop has had with its invoice state and its dates.
 */
export type AssignSellerPlanInput = { planId: number; startNow: boolean; status: boolean };

export type AssignSellerPlanResult = {
  invoiceId: number;
  startDate: string;
  endDate: string;
  total: number;
  lines: { code: string; title: string; price: number }[];
};

/**
 * خطة: assign a plan to a seller, the old managesubscriptionplan flow (add → plan_confirm →
 * addNewPlan). The refusals are the old ones and in the old order: a plan invoice for this
 * seller that is not settled, then a seller already holding more products than the new plan
 * allows. The money is the new plan's subscription price minus the unused part of the current
 * plan when the plan starts now, plus the joining fee, plus tax as its own line, plus any
 * previous balance carried on the last invoice.
 *
 * The old flow also emails the seller; this writes the invoice and the plan and sends nothing.
 */
export async function assignSellerPlan(
  sellerId: number,
  input: AssignSellerPlanInput,
): Promise<AssignSellerPlanResult> {
  const plan = await db.purpletreeVendorPlan.findUnique({ where: { plan_id: input.planId } });
  if (!plan) throw new BadRequestException("الخطة مش موجودة.");

  const lastInvoice = await db.purpletreeVendorPlanInvoice.findFirst({
    where: { seller_id: sellerId },
    orderBy: { invoice_id: "desc" },
    select: { invoice_id: true, status_id: true },
  });
  if (lastInvoice && lastInvoice.status_id !== 2) {
    throw new BadRequestException("فيه فاتورة خطة لسه متسددتش للبائع ده.");
  }

  const held = await db.purpletreeVendorProducts.count({ where: { seller_id: sellerId } });
  if (held > plan.no_of_product) {
    throw new BadRequestException("البائع عنده منتجات أكتر من اللي الخطة الجديدة بتسمح بيه.");
  }

  const now = new Date();
  // The old rows carry zero dates, and Prisma hands those back as an invalid Date rather than
  // throwing on a read — an invalid Date written back is a P2020. Everything below treats a
  // date it cannot read as absent.
  const usable = (value: Date | null | undefined): Date | null =>
    value && Number.isFinite(value.getTime()) ? value : null;
  // Read through the zero-date lens: a zero in these columns makes Prisma throw P2020 on the
  // read itself, which is what this flow hit first.
  const currentRows = await db.$queryRaw<
    { plan_id: number; start_date: string | null; end_date: string | null; new_end_date: string | null }[]
  >`
    SELECT plan_id,
           ${Prisma.raw(oldDateSql("start_date"))} AS start_date,
           ${Prisma.raw(oldDateSql("end_date"))} AS end_date,
           ${Prisma.raw(oldDateSql("new_end_date"))} AS new_end_date
    FROM oc_purpletree_vendor_seller_plan
    WHERE seller_id = ${sellerId}
    ORDER BY id DESC
    LIMIT 1
  `;
  const asDate = (value: string | null): Date | null => {
    if (!value) return null;
    const parsed = new Date(value.includes("T") ? value : value.replace(" ", "T"));
    return Number.isFinite(parsed.getTime()) ? parsed : null;
  };
  const currentRow = currentRows[0];
  const current = currentRow
    ? {
        plan_id: currentRow.plan_id,
        start_date: asDate(currentRow.start_date),
        end_date: asDate(currentRow.end_date),
        new_end_date: asDate(currentRow.new_end_date),
      }
    : null;
  const currentPlan = current
    ? await db.purpletreeVendorPlan.findUnique({ where: { plan_id: current.plan_id } })
    : null;

  // remindPrice: the unused part of the plan the seller is on now, credited when the new plan
  // starts immediately. Starting at the end of the current plan credits nothing.
  let credit = 0;
  const currentStart = usable(current?.start_date);
  if (input.startNow && currentStart && currentPlan) {
    const elapsedDays = Math.floor((now.getTime() - currentStart.getTime()) / 86_400_000);
    const remaining = currentPlan.validity - elapsedDays;
    if (remaining >= 0) credit = (Number(currentPlan.subscription_price) * remaining) / currentPlan.validity;
  }

  const previousBalance = lastInvoice
    ? Number(
        (
          await db.purpletreeVendorPlanInvoiceItem.findFirst({
            where: { invoice_id: lastInvoice.invoice_id, code: "previous_balance" },
            select: { price: true },
          })
        )?.price ?? 0,
      )
    : 0;

  const settings = await db.setting.findMany({
    where: {
      store_id: 0,
      key: { in: ["module_purpletree_multivendor_tax_name", "module_purpletree_multivendor_tax_value"] },
    },
    select: { key: true, value: true },
  });
  const setting = new Map(settings.map((row) => [row.key, row.value]));
  const taxName = setting.get("module_purpletree_multivendor_tax_name") ?? "";
  const taxPercent = Number(setting.get("module_purpletree_multivendor_tax_value") ?? 0) || 0;

  // The old flow credits the unused part of the current plan against the new plan's price and
  // prints that net figure as the plan line, with the joining fee added to it.
  const planPrice = Number(plan.subscription_price) - credit;
  const planLine = planPrice + Number(plan.joining_fee);
  const taxable = planLine + previousBalance;
  const taxAmount = (taxable * taxPercent) / 100;
  const total = planLine + taxAmount + previousBalance;

  const startDate = input.startNow
    ? now
    : usable(current?.new_end_date) ??
      usable(current?.end_date) ??
      (currentStart ? new Date(currentStart.getTime() + (currentPlan?.validity ?? 0) * 86_400_000) : now);
  const endDate = new Date(startDate.getTime() + plan.validity * 86_400_000);

  const lines: { code: string; title: string; price: number; sortOrder: number }[] = [
    { code: "plan", title: "خطة الاشتراك", price: planLine, sortOrder: 1 },
  ];
  if (taxAmount !== 0) {
    lines.push({ code: "tax", title: `${taxName} (${taxPercent}%)`.trim(), price: taxAmount, sortOrder: 2 });
  }
  if (previousBalance !== 0) {
    lines.push({ code: "previous_balance", title: "رصيد سابق", price: previousBalance, sortOrder: 3 });
  }

  const invoiceId = await db.$transaction(async (tx) => {
    const invoice = await tx.purpletreeVendorPlanInvoice.create({
      data: {
        plan_id: plan.plan_id,
        seller_id: sellerId,
        payment_mode: "",
        status_id: total <= 0 ? 2 : 1,
        created_date: now,
      },
      select: { invoice_id: true },
    });
    for (const line of lines) {
      await tx.purpletreeVendorPlanInvoiceItem.create({
        data: {
          invoice_id: invoice.invoice_id,
          code: line.code,
          title: line.title.slice(0, 30),
          price: line.price,
          sort_order: line.sortOrder,
        },
      });
    }
    await tx.purpletreeVendorSellerPlan.create({
      data: {
        invoice_id: invoice.invoice_id,
        plan_id: plan.plan_id,
        seller_id: sellerId,
        reminder: 0,
        reminder1: 0,
        reminder2: 0,
        status: input.status ? 1 : 0,
        new_status: 0,
        start_date: startDate,
        end_date: endDate,
        new_end_date: endDate,
        created_date: now,
        modified_date: now,
      },
    });
    await tx.purpletreeVendorPlanSubscription.create({
      data: { seller_id: sellerId, status_id: 0, created_date: now, modified_date: now },
    });
    return invoice.invoice_id;
  });

  return {
    invoiceId,
    startDate: startDate.toISOString(),
    endDate: endDate.toISOString(),
    total,
    lines: lines.map((line) => ({ code: line.code, title: line.title, price: line.price })),
  };
}

export async function getAdminSellerPlan(sellerId: number): Promise<AdminSellerPlanView> {
  const [person, store, rows, productsUsed] = await Promise.all([
    db.customer.findUnique({ where: { customer_id: sellerId }, select: { firstname: true, lastname: true } }),
    db.purpletreeVendorStores.findFirst({ where: { seller_id: sellerId }, select: { store_name: true } }),
    // The old rows carry zero dates (0000-00-00) for a plan that never ended, which Prisma
    // cannot parse as DateTime, so the dates are read as strings and the zero becomes null.
    db.$queryRaw<
      { id: number; plan_id: number; status: number; new_status: number; invoice_id: number; start_date: string | null; end_date: string | null }[]
    >`
      SELECT id, plan_id, status, new_status, invoice_id,
             ${Prisma.raw(oldDateSql("start_date"))} AS start_date,
             ${Prisma.raw(oldDateSql("end_date"))} AS end_date
      FROM oc_purpletree_vendor_seller_plan
      WHERE seller_id = ${sellerId}
      ORDER BY id DESC
    `,
    db.purpletreeVendorProducts.count({ where: { seller_id: sellerId } }),
  ]);

  const planIds = [...new Set(rows.map((row) => row.plan_id))];
  const invoiceIds = [...new Set(rows.map((row) => row.invoice_id))];
  const [names, plans, invoices] = await Promise.all([
    planIds.length
      ? db.purpletreeVendorPlanDescription.findMany({
          where: { plan_id: { in: planIds }, language_id: 1 },
          select: { plan_id: true, plan_name: true },
        })
      : [],
    planIds.length
      ? db.purpletreeVendorPlan.findMany({
          where: { plan_id: { in: planIds } },
          select: { plan_id: true, no_of_product: true },
        })
      : [],
    invoiceIds.length
      ? db.purpletreeVendorPlanInvoice.findMany({
          where: { invoice_id: { in: invoiceIds } },
          select: { invoice_id: true, status_id: true },
        })
      : [],
  ]);
  const nameByPlan = new Map(names.map((row) => [row.plan_id, row.plan_name]));
  const allowedByPlan = new Map(plans.map((row) => [row.plan_id, row.no_of_product]));
  const statusIds = [...new Set(invoices.map((row) => row.status_id))];
  const statusNames = statusIds.length
    ? await db.purpletreeVendorPlanInvoiceStatusL.findMany({
        where: { status_id: { in: statusIds }, language_id: 1 },
        select: { status_id: true, status: true },
      })
    : [];
  const nameByStatus = new Map(statusNames.map((row) => [row.status_id, row.status]));
  const statusByInvoice = new Map(
    invoices.map((row) => [row.invoice_id, nameByStatus.get(row.status_id) ?? ""]),
  );

  const current = rows[0];

  return {
    sellerId,
    sellerName: person ? `${person.firstname} ${person.lastname}`.trim() : `بائع ${sellerId}`,
    storeName: store?.store_name ?? "",
    productsUsed,
    productsAllowed: current ? allowedByPlan.get(current.plan_id) ?? null : null,
    currentPlanName: current ? nameByPlan.get(current.plan_id) ?? "" : "",
    currentPlanEnds: current ? current.end_date : null,
    rows: rows.map((row) => ({
      id: row.id,
      planName: nameByPlan.get(row.plan_id) ?? `خطة ${row.plan_id}`,
      status: row.status,
      newStatus: row.new_status,
      invoiceId: row.invoice_id,
      invoiceStatus: statusByInvoice.get(row.invoice_id) ?? "",
      startDate: row.start_date,
      endDate: row.end_date,
    })),
  };
}

export async function generateCommissionInvoices(
  ids: number[],
): Promise<{ invoices: { invoiceId: number; sellerId: number; rows: number }[] }> {
  const clean = [...new Set(ids.filter((id) => Number.isInteger(id) && id > 0))];
  if (clean.length === 0) throw new BadRequestException("اختار سطر عمولة واحد على الأقل.");
  const rows = await db.purpletreeVendorCommissions.findMany({
    where: { id: { in: clean } },
    select: {
      id: true,
      seller_id: true,
      order_id: true,
      product_id: true,
      commission: true,
      commission_fixed: true,
      commission_percent: true,
      commission_shipping: true,
      invoice_status: true,
    },
  });
  const open = rows.filter((row) => row.invoice_status === 0);
  if (open.length === 0) throw new BadRequestException("السطور المختارة مفوترة بالفعل.");

  const bySeller = new Map<number, typeof open>();
  for (const row of open) {
    const list = bySeller.get(row.seller_id) ?? [];
    list.push(row);
    bySeller.set(row.seller_id, list);
  }

  const created: { invoiceId: number; sellerId: number; rows: number }[] = [];
  await db.$transaction(async (tx) => {
    for (const [sellerId, list] of bySeller) {
      const orderIds = [...new Set(list.map((row) => row.order_id))];
      const sold = await tx.orderProduct.findMany({
        where: { order_id: { in: orderIds } },
        select: { order_id: true, total: true },
      });
      const totalByOrder = new Map<number, number>();
      for (const line of sold) {
        totalByOrder.set(line.order_id, (totalByOrder.get(line.order_id) ?? 0) + Number(line.total));
      }
      let totalAmount = 0;
      let totalCommission = 0;
      for (const row of list) {
        totalAmount += totalByOrder.get(row.order_id) ?? 0;
        totalCommission += Number(row.commission);
      }
      const invoice = await tx.purpletreeVendorCommissionInvoice.create({
        data: {
          total_amount: totalAmount,
          total_commission: totalCommission,
          total_pay_amount: totalAmount - totalCommission,
          seller_coupon_amount: 0,
          created_at: new Date(),
        },
        select: { id: true },
      });
      for (const row of list) {
        await tx.purpletreeVendorCommissionInvoiceItems.create({
          data: {
            commission_id: row.id,
            link_id: invoice.id,
            order_id: row.order_id,
            product_id: row.product_id,
            seller_id: sellerId,
            commission_fixed: row.commission_fixed,
            commission_percent: row.commission_percent,
            commission_shipping: row.commission_shipping,
            total_commission: Number(row.commission),
          },
        });
        await tx.purpletreeVendorCommissions.update({
          where: { id: row.id },
          data: { invoice_status: 1 },
        });
      }
      created.push({ invoiceId: invoice.id, sellerId, rows: list.length });
    }
  });
  return { invoices: created };
}

export type SellerProductEdit = {
  productId: number;
  name: string;
  description: string;
  tag: string;
  metaTitle: string;
  metaDescription: string;
  metaKeyword: string;
  model: string;
  sku: string;
  location: string;
  price: number;
  quantity: number;
  minimum: number;
  points: number;
  weight: number;
  length: number;
  width: number;
  height: number;
  status: boolean;
  subtract: boolean;
  image: string | null;
  dateAvailable: string;
  categoryIds: number[];
  manufacturerId: number;
  /** تبويب الخصائص: the attribute values this product carries. */
  attributes?: { attributeId: number; name: string; text: string }[];
  /** تبويب عروض خاصة: the special prices with their windows. */
  specials?: { price: number; dateStart: string; dateEnd: string }[];
  /** تبويب خصومات: the quantity discounts. */
  discounts?: { quantity: number; price: number; dateStart: string; dateEnd: string }[];
  /** تبويب روابط: the products this one is related to. */
  relatedIds?: number[];
  /** تبويب صور إضافية: the extra images. */
  images?: { id: number; image: string }[];
  /** تبويب خيارات: the options this product offers. */
  options?: { optionId: number; required: boolean; valueIds: number[] }[];
};

/** One product of this shop, as the edit form needs it. */
export async function getSellerProduct(
  sellerId: number,
  productId: number,
  languageId: number,
): Promise<SellerProductEdit | null> {
  const owned = await db.purpletreeVendorProducts.count({ where: { seller_id: sellerId, product_id: productId } });
  if (owned === 0) return null;
  // date_available holds 0000-00-00 on 731 carried-over products, and Prisma throws on a zero
  // date, which would take the whole form down for those products; read it through the lens.
  const availableRows = await db.$queryRaw<{ date_available: string | null }[]>`
    SELECT ${Prisma.raw(oldDateSql("date_available"))} AS date_available
    FROM oc_product WHERE product_id = ${productId}
  `;
  const product = await db.product.findUnique({
    where: { product_id: productId },
    select: {
      product_id: true,
      model: true,
      sku: true,
      location: true,
      price: true,
      quantity: true,
      minimum: true,
      points: true,
      weight: true,
      length: true,
      width: true,
      height: true,
      status: true,
      subtract: true,
      image: true,
      manufacturer_id: true,
      productDescriptions: {
        where: { language_id: languageId },
        select: { name: true, description: true, tag: true, meta_title: true, meta_description: true, meta_keyword: true },
        take: 1,
      },
      productToCategories: { select: { category_id: true } },
      productSpecials: {
        select: { product_special_id: true, price: true, date_start: true, date_end: true },
        orderBy: { product_special_id: "asc" },
      },
      productDiscounts: {
        select: { product_discount_id: true, quantity: true, price: true, date_start: true, date_end: true },
        orderBy: { product_discount_id: "asc" },
      },
      productRelatedLinks: { select: { related_id: true } },
      productImages: { select: { product_image_id: true, image: true }, orderBy: { sort_order: "asc" } },
      productOptions: { select: { option_id: true, value: true, required: true } },
      productAttributes: {
        where: { language_id: languageId },
        select: { attribute_id: true, text: true, attribute: { select: { attributeDescriptions: { where: { language_id: languageId }, select: { name: true }, take: 1 } } } },
      },
    },
  });
  if (!product) return null;
  const text = product.productDescriptions[0];
  return {
    productId: product.product_id,
    name: text?.name ?? "",
    description: text?.description ?? "",
    tag: text?.tag ?? "",
    metaTitle: text?.meta_title ?? "",
    metaDescription: text?.meta_description ?? "",
    metaKeyword: text?.meta_keyword ?? "",
    model: product.model,
    sku: product.sku,
    location: product.location,
    price: toNumber(product.price),
    quantity: product.quantity,
    minimum: product.minimum,
    points: product.points,
    weight: toNumber(product.weight),
    length: toNumber(product.length),
    width: toNumber(product.width),
    height: toNumber(product.height),
    status: product.status,
    subtract: product.subtract,
    image: product.image || null,
    dateAvailable: oldDateDay(availableRows[0]?.date_available) ?? "",
    categoryIds: product.productToCategories.map((row: { category_id: number }) => row.category_id),
    manufacturerId: product.manufacturer_id,
    relatedIds: product.productRelatedLinks.map((row: { related_id: number }) => row.related_id),
    images: product.productImages.map((row) => ({ id: row.product_image_id, image: row.image ?? "" })),
    options: product.productOptions.map((row) => ({
      optionId: row.option_id,
      required: row.required,
      valueIds: (() => {
        try {
          const parsed = JSON.parse(row.value || "[]");
          return Array.isArray(parsed) ? parsed.map((value) => Number(value)).filter((value) => Number.isInteger(value)) : [];
        } catch {
          return [];
        }
      })(),
    })),
    discounts: product.productDiscounts.map((row) => ({
      id: row.product_discount_id,
      quantity: row.quantity,
      price: toNumber(row.price),
      dateStart: row.date_start ? row.date_start.toISOString().slice(0, 10) : "",
      dateEnd: row.date_end ? row.date_end.toISOString().slice(0, 10) : "",
    })),
    specials: product.productSpecials.map((row) => ({
      id: row.product_special_id,
      price: toNumber(row.price),
      dateStart: row.date_start ? row.date_start.toISOString().slice(0, 10) : "",
      dateEnd: row.date_end ? row.date_end.toISOString().slice(0, 10) : "",
    })),
    attributes: product.productAttributes.map((row) => ({
      attributeId: row.attribute_id,
      name: row.attribute.attributeDescriptions[0]?.name ?? `#${row.attribute_id}`,
      text: row.text,
    })),
  };
}

/**
 * تبويب خيارات: the seller's own options with their values, and the product's chosen ones.
 *
 * The whole option tree is small and is sent with the page, so the form can filter values
 * as the seller picks an option without a second round trip.
 */
export async function listSellerOptionTree(
  sellerId: number,
  languageId: number,
): Promise<{ optionId: number; name: string; values: { id: number; name: string }[] }[]> {
  const links = await db.purpletreeVendorOption.findMany({ where: { seller_id: sellerId }, select: { option_id: true } });
  if (links.length === 0) return [];
  const ids = links.map((row) => row.option_id);
  const [names, values, valueNames] = await Promise.all([
    db.optionDescription.findMany({ where: { option_id: { in: ids }, language_id: languageId }, select: { option_id: true, name: true } }),
    db.optionValue.findMany({ where: { option_id: { in: ids } }, select: { option_value_id: true, option_id: true }, orderBy: { sort_order: "asc" } }),
    db.optionValueDescription.findMany({
      where: { option_id: { in: ids }, language_id: languageId },
      select: { option_value_id: true, name: true },
    }),
  ]);
  const optionName = new Map(names.map((row) => [row.option_id, row.name]));
  const valueName = new Map(valueNames.map((row) => [row.option_value_id, row.name]));
  return ids.map((id) => ({
    optionId: id,
    name: optionName.get(id) ?? `#${id}`,
    values: values
      .filter((value) => value.option_id === id)
      .map((value) => ({ id: value.option_value_id, name: valueName.get(value.option_value_id) ?? `#${value.option_value_id}` })),
  }));
}

/**
 * تبويب خيارات: write the product's options.
 *
 * An option the form sends is rewritten as a whole (its value set is what the form shows),
 * an option it does not send is left alone, and only an option the seller removed is
 * deleted along with its values.
 */
export async function setSellerProductOptions(
  sellerId: number,
  productId: number,
  entries: { optionId: number; required: boolean; valueIds: number[] }[],
  removed: number[] = [],
): Promise<{ saved: number }> {
  const owned = await db.purpletreeVendorProducts.count({ where: { seller_id: sellerId, product_id: productId } });
  if (owned === 0) throw new BadRequestException("المنتج مش موجود في متجرك.");
  const product = await db.product.findUnique({ where: { product_id: productId }, select: { price: true, quantity: true } });
  const clean = entries
    .filter((entry) => Number.isInteger(entry.optionId) && entry.optionId > 0 && entry.valueIds.length > 0)
    .map((entry) => ({ ...entry, valueIds: [...new Set(entry.valueIds.filter((id) => Number.isInteger(id) && id > 0))] }))
    .filter((entry) => entry.valueIds.length > 0);

  await db.$transaction(async (tx) => {
    for (const entry of clean) {
      const existing = await tx.productOption.findFirst({
        where: { product_id: productId, option_id: entry.optionId },
        select: { product_option_id: true },
      });
      const value = JSON.stringify(entry.valueIds.map(String));
      let productOptionId: number;
      if (existing) {
        await tx.productOption.update({
          where: { product_option_id: existing.product_option_id },
          data: { value, required: entry.required },
        });
        productOptionId = existing.product_option_id;
        // The form shows this option's whole value set, so rewriting it is not a loss.
        await tx.productOptionValue.deleteMany({ where: { product_option_id: productOptionId } });
      } else {
        const created = await tx.productOption.create({
          data: { product_id: productId, option_id: entry.optionId, value, required: entry.required },
        });
        productOptionId = created.product_option_id;
      }
      for (const optionValueId of entry.valueIds) {
        await tx.productOptionValue.create({
          data: {
            product_option_id: productOptionId,
            product_id: productId,
            option_id: entry.optionId,
            option_value_id: optionValueId,
            upc: "",
            sku: "",
            option_barcode: "",
            quantity: product?.quantity ?? 0,
            subtract: true,
            price: 0,
            price_prefix: "+",
            points: 0,
            points_prefix: "+",
            weight: 0,
            weight_prefix: "+",
          },
        });
      }
    }
    if (removed.length > 0) {
      const doomed = await tx.productOption.findMany({
        where: { product_id: productId, option_id: { in: removed } },
        select: { product_option_id: true },
      });
      const ids = doomed.map((row) => row.product_option_id);
      if (ids.length > 0) {
        await tx.productOptionValue.deleteMany({ where: { product_option_id: { in: ids } } });
        await tx.productOption.deleteMany({ where: { product_option_id: { in: ids } } });
      }
    }
  });
  return { saved: clean.length };
}

/**
 * تبويب متاجر: which stores the product is listed in.
 *
 * The form shows every store, so replacing the set is safe here — there is nothing
 * off-form to lose.
 */
export async function setSellerProductStores(
  sellerId: number,
  productId: number,
  storeIds: number[],
): Promise<{ saved: number }> {
  const owned = await db.purpletreeVendorProducts.count({ where: { seller_id: sellerId, product_id: productId } });
  if (owned === 0) throw new BadRequestException("المنتج مش موجود في متجرك.");
  // The form offers the same list the read side builds: the rows in oc_store, or the
  // default store (store_id 0, which has no row there) on a single-store shop.
  const known = await db.store.findMany({ where: { store_id: { in: storeIds } }, select: { store_id: true } });
  const offerable = new Set(known.map((row) => row.store_id));
  if (offerable.size === 0 && (await db.store.count()) === 0) offerable.add(0);
  const clean = [...new Set(storeIds.filter((storeId) => offerable.has(storeId)))];
  await db.$transaction(async (tx) => {
    await tx.productToStore.deleteMany({ where: { product_id: productId } });
    if (clean.length > 0) {
      await tx.productToStore.createMany({ data: clean.map((storeId) => ({ product_id: productId, store_id: storeId })) });
    }
  });
  return { saved: clean.length };
}

/** The stores the product form offers, and the one this product is already listed in. */
export async function listSellerStores(productId: number): Promise<{ storeId: number; name: string; checked: boolean }[]> {
  const [stores, links] = await Promise.all([
    db.store.findMany({ orderBy: { store_id: "asc" }, select: { store_id: true, name: true } }),
    db.productToStore.findMany({ where: { product_id: productId }, select: { store_id: true } }),
  ]);
  const linked = new Set(links.map((row) => row.store_id));
  const list = stores.map((store) => ({ storeId: store.store_id, name: store.name, checked: linked.has(store.store_id) }));
  // OpenCart keeps the default store as store_id 0 with no row in oc_store, so a store
  // list read straight from that table would be empty for a single-store shop.
  if (list.length === 0) list.push({ storeId: 0, name: "الافتراضي", checked: linked.has(0) });
  return list;
}

/**
 * تبويب صور إضافية: the product's extra images.
 *
 * Same rule as the other tabs: a row the form shows is updated by its id, a new row is
 * added, and only a row the seller removed by hand is deleted.
 */
export async function setSellerProductImages(
  sellerId: number,
  productId: number,
  entries: { id?: number; image: string }[],
  removed: number[] = [],
): Promise<{ saved: number }> {
  const owned = await db.purpletreeVendorProducts.count({ where: { seller_id: sellerId, product_id: productId } });
  if (owned === 0) throw new BadRequestException("المنتج مش موجود في متجرك.");
  const clean = entries
    .map((entry) => ({ id: entry.id, image: String(entry.image ?? "").trim() }))
    .filter((entry) => entry.image !== "");
  await db.$transaction(async (tx) => {
    let sort = 0;
    for (const entry of clean) {
      if (entry.id && entry.id > 0) {
        await tx.productImage.updateMany({
          where: { product_image_id: entry.id, product_id: productId },
          data: { image: entry.image, sort_order: sort },
        });
      } else {
        await tx.productImage.create({ data: { product_id: productId, image: entry.image, sort_order: sort } });
      }
      sort += 1;
    }
    if (removed.length > 0) {
      await tx.productImage.deleteMany({ where: { product_id: productId, product_image_id: { in: removed } } });
    }
  });
  return { saved: clean.length };
}

/**
 * تبويب روابط: replace the products this one is related to.
 *
 * Only products the seller owns can be related, so a seller cannot link a product of
 * another shop into their own page.
 */
export async function setSellerProductRelated(
  sellerId: number,
  productId: number,
  relatedIds: number[],
): Promise<{ saved: number }> {
  const owned = await db.purpletreeVendorProducts.count({ where: { seller_id: sellerId, product_id: productId } });
  if (owned === 0) throw new BadRequestException("المنتج مش موجود في متجرك.");
  const mine = await db.purpletreeVendorProducts.findMany({
    where: { seller_id: sellerId, product_id: { in: relatedIds } },
    select: { product_id: true },
  });
  const clean = [...new Set(mine.map((row) => row.product_id))].filter((id) => id !== productId);
  await db.$transaction(async (tx) => {
    await tx.productRelated.deleteMany({ where: { product_id: productId } });
    if (clean.length > 0) {
      await tx.productRelated.createMany({ data: clean.map((id) => ({ product_id: productId, related_id: id })) });
    }
  });
  return { saved: clean.length };
}

/**
 * تبويب خصومات: replace the product's quantity discounts.
 *
 * A discount is a price that starts at a quantity; rows without a quantity or a price
 * are not written, and the set is replaced in one transaction.
 */
export async function setSellerProductDiscounts(
  sellerId: number,
  productId: number,
  entries: { id?: number; quantity: number; price: number; dateStart: string; dateEnd: string }[],
  removed: number[] = [],
): Promise<{ saved: number }> {
  const owned = await db.purpletreeVendorProducts.count({ where: { seller_id: sellerId, product_id: productId } });
  if (owned === 0) throw new BadRequestException("المنتج مش موجود في متجرك.");
  const clean = entries
    .filter((entry) => Number.isFinite(entry.price) && entry.price > 0 && Number.isInteger(entry.quantity) && entry.quantity > 0)
    .map((entry) => ({
      id: entry.id,
      quantity: entry.quantity,
      price: entry.price,
      dateStart: dateOr(entry.dateStart, new Date()),
      dateEnd: dateOrNull(entry.dateEnd),
    }));
  await db.$transaction(async (tx) => {
    // Nothing the form never showed is deleted: only what the seller removed by hand.
    if (removed.length > 0) {
      await tx.productDiscount.deleteMany({ where: { product_id: productId, product_discount_id: { in: removed } } });
    }
    for (const entry of clean) {
      if (entry.id && entry.id > 0) {
        await tx.productDiscount.updateMany({
          where: { product_discount_id: entry.id, product_id: productId },
          data: { quantity: entry.quantity, price: entry.price, date_start: entry.dateStart, date_end: entry.dateEnd },
        });
        continue;
      }
      await tx.productDiscount.create({
        data: {
          product_id: productId,
          customer_group_id: 1,
          quantity: entry.quantity,
          priority: 1,
          price: entry.price,
          date_start: entry.dateStart,
          date_end: entry.dateEnd,
        },
      });
    }
  });
  return { saved: clean.length };
}

/**
 * تبويب عروض خاصة: replace the product's special prices.
 *
 * A special is a price for a window. A row the form shows is updated by its own id, a row
 * without one is added, and only a row the seller removed by hand is deleted — a form that
 * cannot show everything must never delete what it cannot show.
 */
export async function setSellerProductSpecials(
  sellerId: number,
  productId: number,
  entries: { id?: number; price: number; dateStart: string; dateEnd: string }[],
  removed: number[] = [],
): Promise<{ saved: number }> {
  const owned = await db.purpletreeVendorProducts.count({ where: { seller_id: sellerId, product_id: productId } });
  if (owned === 0) throw new BadRequestException("المنتج مش موجود في متجرك.");
  const clean = entries
    .filter((entry) => Number.isFinite(entry.price) && entry.price > 0)
    .map((entry) => ({
      id: entry.id,
      price: entry.price,
      dateStart: dateOrNull(entry.dateStart),
      dateEnd: dateOrNull(entry.dateEnd),
    }));
  await db.$transaction(async (tx) => {
    // Same rule as the other tabs: only the rows the seller removed by hand are deleted.
    if (removed.length > 0) {
      await tx.productSpecial.deleteMany({ where: { product_id: productId, product_special_id: { in: removed } } });
    }
    for (const entry of clean) {
      if (entry.id && entry.id > 0) {
        await tx.productSpecial.updateMany({
          where: { product_special_id: entry.id, product_id: productId },
          data: { price: entry.price, date_start: entry.dateStart, date_end: entry.dateEnd },
        });
        continue;
      }
      await tx.productSpecial.create({
        data: {
          product_id: productId,
          customer_group_id: 1,
          priority: 1,
          price: entry.price,
          date_start: entry.dateStart,
          date_end: entry.dateEnd,
          discount_type: "",
          percentage: "",
        },
      });
    }
  });
  return { saved: clean.length };
}

/** تبويب الخصائص: the attributes a seller can attach to a product, named in this language. */
export async function listSellerAttributes(languageId: number): Promise<{ attributeId: number; name: string }[]> {
  const rows = await db.attribute.findMany({
    orderBy: { attribute_id: "asc" },
    select: {
      attribute_id: true,
      attributeDescriptions: { where: { language_id: languageId }, select: { name: true }, take: 1 },
    },
  });
  return rows.map((row) => ({
    attributeId: row.attribute_id,
    name: row.attributeDescriptions[0]?.name ?? `#${row.attribute_id}`,
  }));
}

/**
 * تبويب الخصائص: replace the product's attribute values with the ones the seller sent.
 *
 * Only the seller's own product can be written, and the whole set is replaced in one
 * transaction so a half-saved form cannot leave two values for the same attribute.
 */
export async function setSellerProductAttributes(
  sellerId: number,
  productId: number,
  languageId: number,
  entries: { attributeId: number; text: string }[],
  removed: number[] = [],
): Promise<{ saved: number }> {
  const owned = await db.purpletreeVendorProducts.count({ where: { seller_id: sellerId, product_id: productId } });
  if (owned === 0) throw new BadRequestException("المنتج مش موجود في متجرك.");
  const clean = entries
    .filter((entry) => Number.isInteger(entry.attributeId) && entry.attributeId > 0)
    .map((entry) => ({ attributeId: entry.attributeId, text: String(entry.text ?? "").trim() }))
    .filter((entry) => entry.text !== "");
  await db.$transaction(async (tx) => {
    // An attribute has a natural key, so a value the form shows is upserted and a value it
    // never showed is left exactly as it is.
    for (const entry of clean) {
      await tx.productAttribute.upsert({
        where: {
          product_id_attribute_id_language_id: {
            product_id: productId,
            attribute_id: entry.attributeId,
            language_id: languageId,
          },
        },
        create: { product_id: productId, attribute_id: entry.attributeId, language_id: languageId, text: entry.text },
        update: { text: entry.text },
      });
    }
    if (removed.length > 0) {
      await tx.productAttribute.deleteMany({
        where: { product_id: productId, language_id: languageId, attribute_id: { in: removed } },
      });
    }
  });
  return { saved: clean.length };
}

/** Saving the shop's own product: the row, its text in this language, and its categories. */
export async function updateSellerProduct(
  sellerId: number,
  productId: number,
  input: SellerProductEdit,
  languageId: number,
): Promise<void> {
  const owned = await db.purpletreeVendorProducts.count({ where: { seller_id: sellerId, product_id: productId } });
  if (owned === 0) throw new BadRequestException("المنتج مش على متجرك.");
  await db.$transaction(async (tx) => {
    await tx.product.update({
      where: { product_id: productId },
      data: {
        model: input.model,
        sku: input.sku,
        location: input.location,
        price: input.price,
        quantity: input.quantity,
        minimum: input.minimum > 0 ? input.minimum : 1,
        points: input.points,
        weight: input.weight,
        length: input.length,
        width: input.width,
        height: input.height,
        status: input.status,
        subtract: input.subtract,
        image: input.image,
        manufacturer_id: input.manufacturerId,
        ...(dateOrNull(input.dateAvailable ? `${input.dateAvailable}T00:00:00Z` : null)
          ? { date_available: dateOrNull(`${input.dateAvailable}T00:00:00Z`) as Date }
          : {}),
        date_modified: new Date(),
      },
    });
    const existing = await tx.productDescription.findFirst({
      where: { product_id: productId, language_id: languageId },
      select: { product_id: true },
    });
    const text = {
      name: input.name,
      description: input.description,
      tag: input.tag,
      meta_title: input.metaTitle,
      meta_description: input.metaDescription,
      meta_keyword: input.metaKeyword,
    };
    if (existing) {
      await tx.productDescription.update({
        where: { product_id_language_id: { product_id: productId, language_id: languageId } },
        data: text,
      });
    } else {
      await tx.productDescription.create({ data: { product_id: productId, language_id: languageId, ...text } });
    }
    await tx.productToCategory.deleteMany({ where: { product_id: productId } });
    if (input.categoryIds.length > 0) {
      await tx.productToCategory.createMany({
        data: input.categoryIds.map((categoryId) => ({ product_id: productId, category_id: categoryId })),
      });
    }
  });
}

export type AdminPendingPlanInvoiceRow = {
  id: number;
  planName: string;
  sellerName: string;
  subscriptionStatus: string;
  invoiceStatus: string;
  startDate: string;
  createdDate: string;
  invoiceId: number;
};

/**
 * الفواتير المعلقة: the plan invoices a seller has not settled yet, in the old screen's eight columns.
 *
 * A row is a seller plan whose invoice is not marked paid, so the pending ones are the rows whose invoice
 * status is anything but the store's paid status; the seller's name comes from the customer row, the plan
 * from its description.
 */
export async function listAdminPendingPlanInvoices(languageId: number): Promise<AdminPendingPlanInvoiceRow[]> {
  const rows = await db.$queryRaw<
    {
      id: number;
      invoice_id: number;
      plan_name: string | null;
      firstname: string | null;
      lastname: string | null;
      subscription_status: string | null;
      invoice_status: string | null;
      start_date: string | null;
      created_date: string | null;
    }[]
  >`
    SELECT sp.id, sp.invoice_id, pd.plan_name,
           c.firstname, c.lastname,
           psl.status AS subscription_status,
           isl.status AS invoice_status,
           CAST(sp.start_date AS CHAR) AS start_date,
           CAST(sp.created_date AS CHAR) AS created_date
    FROM oc_purpletree_vendor_seller_plan sp
    LEFT JOIN oc_purpletree_vendor_plan_description pd
      ON pd.plan_id = sp.plan_id AND pd.language_id = ${languageId}
    LEFT JOIN oc_customer c ON c.customer_id = sp.seller_id
    LEFT JOIN oc_purpletree_vendor_plan_invoice_status_l psl
      ON psl.status_id = sp.status AND psl.language_id = ${languageId}
    LEFT JOIN oc_purpletree_vendor_plan_invoice i ON i.invoice_id = sp.invoice_id
    LEFT JOIN oc_purpletree_vendor_plan_invoice_status_l isl
      ON isl.status_id = i.status_id AND isl.language_id = ${languageId}
    ORDER BY sp.id DESC
    LIMIT 200
  `;
  const day = (value: string | null) => (value && !value.startsWith("0000") ? value.slice(0, 10) : "");
  return rows.map((row) => ({
    id: row.id,
    planName: row.plan_name ?? "",
    sellerName: `${row.firstname ?? ""} ${row.lastname ?? ""}`.trim(),
    subscriptionStatus: row.subscription_status ?? "",
    invoiceStatus: row.invoice_status ?? "",
    startDate: day(row.start_date),
    createdDate: day(row.created_date),
    invoiceId: row.invoice_id,
  }));
}

export type AdminSellerAreaRow = {
  id: number;
  name: string;
  sortOrder: number;
  status: boolean;
};

/** مناطق البائع: the areas a seller can be listed under, name per language. */
export async function listAdminSellerAreas(languageId: number): Promise<AdminSellerAreaRow[]> {
  const rows = await db.purpletreeVendorArea.findMany({
    orderBy: { sort_order: "asc" },
    select: { area_id: true, sort_order: true, status: true },
  });
  const names = rows.length
    ? await db.purpletreeVendorAreaDiscaription.findMany({
        where: { area_id: { in: rows.map((row) => row.area_id) }, language_id: languageId },
        select: { area_id: true, area_name: true },
      })
    : [];
  const nameById = new Map(names.map((row) => [row.area_id, row.area_name]));
  return rows.map((row) => ({
    id: row.area_id,
    name: nameById.get(row.area_id) ?? "",
    sortOrder: row.sort_order,
    status: row.status,
  }));
}

/** A new area, or a renamed one, in this language. */
export async function saveAdminSellerArea(input: {
  id?: number;
  name: string;
  sortOrder: number;
  status: boolean;
  languageId: number;
}): Promise<number> {
  return db.$transaction(async (tx) => {
    let areaId = Number(input.id ?? 0);
    if (areaId > 0) {
      await tx.purpletreeVendorArea.update({
        where: { area_id: areaId },
        data: { sort_order: input.sortOrder, status: input.status },
      });
    } else {
      const created = await tx.purpletreeVendorArea.create({
        data: { language_id: input.languageId, area_name: input.name, sort_order: input.sortOrder, status: input.status },
        select: { area_id: true },
      });
      areaId = created.area_id;
    }
    const existing = await tx.purpletreeVendorAreaDiscaription.findFirst({
      where: { area_id: areaId, language_id: input.languageId },
      select: { id: true },
    });
    if (existing) {
      await tx.purpletreeVendorAreaDiscaription.update({
        where: { id: existing.id },
        data: { area_name: input.name },
      });
    } else {
      await tx.purpletreeVendorAreaDiscaription.create({
        data: { area_id: areaId, language_id: input.languageId, area_name: input.name },
      });
    }
    return areaId;
  });
}

/** Removing an area, which the old list's حذف does. */
export async function deleteAdminSellerArea(id: number): Promise<void> {
  await db.$transaction(async (tx) => {
    await tx.purpletreeVendorAreaDiscaription.deleteMany({ where: { area_id: id } });
    await tx.purpletreeVendorArea.delete({ where: { area_id: id } });
  });
}

export type AdminSellerContactRow = {
  id: number;
  sellerName: string;
  customerName: string;
  customerEmail: string;
  message: string;
  dateAdded: string;
};

/** رسائل العملاء: what customers wrote to the shops, with the old screen's four filters. */
export async function listAdminSellerContacts(filters: {
  customer?: string;
  seller?: string;
  email?: string;
  dateAdded?: string;
}): Promise<AdminSellerContactRow[]> {
  const rows = await db.purpletreeVendorContact.findMany({
    orderBy: { id: "desc" },
    take: 200,
    select: {
      id: true,
      seller_id: true,
      customer_name: true,
      customer_email: true,
      customer_message: true,
      created_at: true,
      seller: { select: { firstname: true, lastname: true } },
    },
    where: {
      ...(filters.customer ? { customer_name: { contains: filters.customer } } : {}),
      ...(filters.email ? { customer_email: { contains: filters.email } } : {}),
      ...(filters.dateAdded ? { created_at: { gte: new Date(`${filters.dateAdded}T00:00:00Z`) } } : {}),
      ...(filters.seller
        ? {
            seller: {
              OR: [
                { firstname: { contains: filters.seller } },
                { lastname: { contains: filters.seller } },
              ],
            },
          }
        : {}),
    },
  });
  return rows.map((row) => ({
    id: row.id,
    sellerName: `${row.seller.firstname} ${row.seller.lastname}`.trim(),
    customerName: row.customer_name,
    customerEmail: row.customer_email,
    message: row.customer_message,
    dateAdded: row.created_at.toISOString(),
  }));
}

/** Removing a message, which the old list's حذف does. */
export async function deleteAdminSellerContact(id: number): Promise<void> {
  await db.purpletreeVendorContact.delete({ where: { id } });
}

export type AdminVendorCustomFieldRow = {
  id: number;
  name: string;
  location: string;
  type: string;
  sortOrder: number;
  customFieldId: number;
};

/** الحقول المخصصة للبائع: the store's custom fields, with where each one sits in the seller's forms. */
export async function listAdminVendorCustomFields(languageId: number): Promise<AdminVendorCustomFieldRow[]> {
  const rows = await db.$queryRaw<
    { id: number; custom_field_id: number; step_location: string | null; name: string | null; type: string | null; sort_order: number | null }[]
  >`
    SELECT vcf.id, vcf.custom_field_id, vcf.step_location, cfd.name, cf.type, cf.sort_order
    FROM oc_purpletree_vendor_customfield vcf
    LEFT JOIN oc_custom_field cf ON cf.custom_field_id = vcf.custom_field_id
    LEFT JOIN oc_custom_field_description cfd
      ON cfd.custom_field_id = vcf.custom_field_id AND cfd.language_id = ${languageId}
    ORDER BY cf.sort_order ASC, vcf.id ASC
    LIMIT 500
  `;
  return rows.map((row) => ({
    id: row.id,
    customFieldId: row.custom_field_id,
    name: row.name ?? "",
    location: row.step_location ?? "",
    type: row.type ?? "",
    sortOrder: row.sort_order ?? 0,
  }));
}

/** The custom fields the store has, for the form's picker. */
export async function adminCustomFieldChoices(languageId: number): Promise<{ id: number; name: string; type: string }[]> {
  const rows = await db.$queryRaw<{ custom_field_id: number; name: string | null; type: string | null }[]>`
    SELECT cf.custom_field_id, cfd.name, cf.type
    FROM oc_custom_field cf
    LEFT JOIN oc_custom_field_description cfd
      ON cfd.custom_field_id = cf.custom_field_id AND cfd.language_id = ${languageId}
    ORDER BY cfd.name ASC
    LIMIT 500
  `;
  return rows.map((row) => ({ id: row.custom_field_id, name: row.name ?? `#${row.custom_field_id}`, type: row.type ?? "" }));
}

export async function addAdminVendorCustomField(customFieldId: number, location: string): Promise<number> {
  const existing = await db.purpletreeVendorCustomfield.findFirst({ where: { custom_field_id: customFieldId }, select: { id: true } });
  if (existing) throw new BadRequestException("الحقل مضاف بالفعل.");
  const created = await db.purpletreeVendorCustomfield.create({
    data: { custom_field_id: customFieldId, step_location: location },
    select: { id: true },
  });
  return created.id;
}

export async function deleteAdminVendorCustomField(id: number): Promise<void> {
  await db.purpletreeVendorCustomfield.delete({ where: { id } });
}

export type AdminVendorEmailRow = {
  id: number;
  code: string;
  title: string;
  subject: string;
  note: string;
  type: string;
};

/** بريد البائع: the mail templates the store sends sellers, as the old list shows them. */
export async function listAdminVendorEmails(): Promise<AdminVendorEmailRow[]> {
  const rows = await db.purpletreeVendorEmail.findMany({
    orderBy: { id: "asc" },
    take: 200,
    select: { id: true, email_code: true, title: true, subject: true, note: true, type: true },
  });
  return rows.map((row) => ({
    id: row.id,
    code: row.email_code,
    title: row.title,
    subject: row.subject,
    note: row.note,
    type: row.type,
  }));
}

export type AdminVendorZoneRow = {
  id: number;
  sellerName: string;
  zoneName: string;
  zoneDescription: string;
  price: number;
};

/** مناطق البائع (admin): each seller's own shipping zones, as the old المناطق الجغرافية screen lists them. */
export async function listAdminVendorZones(): Promise<AdminVendorZoneRow[]> {
  const rows = await db.purpletreeVendorGeozone.findMany({
    orderBy: [{ seller_id: "asc" }, { geo_zone_id: "asc" }],
    take: 300,
    select: { id: true, seller_id: true, geo_zone_id: true, price: true },
  });
  if (rows.length === 0) return [];
  const [sellers, zones] = await Promise.all([
    db.customer.findMany({
      where: { customer_id: { in: [...new Set(rows.map((row) => row.seller_id))] } },
      select: { customer_id: true, firstname: true, lastname: true },
    }),
    db.geoZone.findMany({
      where: { geo_zone_id: { in: [...new Set(rows.map((row) => row.geo_zone_id))] } },
      select: { geo_zone_id: true, name: true, description: true },
    }),
  ]);
  const sellerById = new Map(sellers.map((row) => [row.customer_id, `${row.firstname} ${row.lastname}`.trim()]));
  const zoneById = new Map(zones.map((row) => [row.geo_zone_id, row]));
  return rows.map((row) => ({
    id: row.id,
    sellerName: sellerById.get(row.seller_id) ?? "",
    zoneName: zoneById.get(row.geo_zone_id)?.name ?? "",
    zoneDescription: zoneById.get(row.geo_zone_id)?.description ?? "",
    price: toNumber(row.price),
  }));
}

export type AdminOnlineRow = {
  ip: string;
  customer: string;
  url: string;
  referer: string;
  lastClick: string;
};

/** المتواجدون الآن: who is on the store right now, with the old report's filters. */
export async function listAdminOnline(filters: { ip?: string; customer?: string }): Promise<AdminOnlineRow[]> {
  const rows = await db.customerOnline.findMany({
    orderBy: { date_added: "desc" },
    take: 300,
    select: { ip: true, customer_id: true, url: true, referer: true, date_added: true },
    where: {
      ...(filters.ip ? { ip: { contains: filters.ip } } : {}),
    },
  });
  const ids = [...new Set(rows.map((row) => row.customer_id).filter((id) => id > 0))];
  const people = ids.length
    ? await db.customer.findMany({
        where: { customer_id: { in: ids } },
        select: { customer_id: true, firstname: true, lastname: true },
      })
    : [];
  const nameById = new Map(people.map((row) => [row.customer_id, `${row.firstname} ${row.lastname}`.trim()]));
  const wanted = filters.customer?.trim();
  return rows
    .map((row) => ({
      ip: row.ip,
      customer: nameById.get(row.customer_id) ?? "",
      url: row.url,
      referer: row.referer,
      lastClick: row.date_added.toISOString(),
    }))
    .filter((row) => (wanted ? row.customer.includes(wanted) : true));
}

export type AdminStatisticRow = { code: string; value: number };

/** إحصائيات: the store's stored statistic counters, which the old screen prints as name and value. */
export async function listAdminStatistics(): Promise<AdminStatisticRow[]> {
  const rows = await db.statistics.findMany({
    orderBy: { statistics_id: "asc" },
    select: { code: true, value: true },
  });
  return rows.map((row) => ({ code: row.code, value: toNumber(row.value) }));
}

/** One line of the bulk export: the columns the old sheet carries for a seller's products. */
export type SellerProductExportRow = {
  productId: number;
  name: string;
  model: string;
  sku: string;
  price: number;
  quantity: number;
  status: boolean;
};

/** The seller's products for the bulk export, printed fields only. */
export async function exportSellerProducts(sellerId: number, languageId: number): Promise<SellerProductExportRow[]> {
  const rows = await db.purpletreeVendorProducts.findMany({
    where: { seller_id: sellerId },
    orderBy: { product_id: "asc" },
    take: 5000,
    select: {
      product_id: true,
      product: {
        select: {
          model: true,
          sku: true,
          price: true,
          quantity: true,
          status: true,
          productDescriptions: { where: { language_id: languageId }, select: { name: true }, take: 1 },
        },
      },
    },
  });
  return rows.flatMap((row) => {
    if (!row.product) return [];
    return [
      {
        productId: row.product_id,
        name: row.product.productDescriptions[0]?.name ?? "",
        model: row.product.model ?? "",
        sku: row.product.sku ?? "",
        price: toNumber(row.product.price),
        quantity: row.product.quantity,
        status: row.product.status,
      },
    ];
  });
}
