import { db } from "../common/db";

/**
 * The multi-vendor lists the old admin shows on its own screens.
 *
 * A seller is a customer in the store's own tables (oc_purpletree_vendor_*), so
 * a row here always resolves back to the seller's store name and the product it
 * points at, never to a copy of either.
 */
export type SellerProductRow = {
  id: number;
  productId: number;
  image: string;
  name: string;
  seller: string;
  model: string;
  price: number;
  quantity: number;
  status: boolean;
  approved: boolean;
};

export type SellerEnquiryRow = {
  id: number;
  seller: string;
  store: string;
  email: string;
  message: string;
  dateAdded: string;
  seen: boolean;
};

async function defaultLanguage(): Promise<number> {
  const first = await db.language.findFirst({ select: { language_id: true }, orderBy: { sort_order: "asc" } });
  return first?.language_id ?? 0;
}

export async function sellerProductRows(): Promise<SellerProductRow[]> {
  const languageId = await defaultLanguage();
  const links = await db.purpletreeVendorProducts.findMany({
    select: { seller_id: true, product_id: true, is_approved: true },
    orderBy: { id: "desc" },
    take: 300,
  });
  const productIds = [...new Set(links.map((row) => row.product_id))];
  const sellerIds = [...new Set(links.map((row) => row.seller_id))];

  const [products, names, stores] = await Promise.all([
    productIds.length
      ? db.product.findMany({
          where: { product_id: { in: productIds } },
          select: {
            product_id: true,
            model: true,
            price: true,
            quantity: true,
            status: true,
            image: true,
          },
        })
      : [],
    productIds.length
      ? db.productDescription.findMany({
          where: { product_id: { in: productIds } },
          select: { product_id: true, name: true, language_id: true },
        })
      : [],
    sellerIds.length
      ? db.kaVendorDescription.findMany({
          where: { customer_id: { in: sellerIds } },
          select: { customer_id: true, name: true, language_id: true },
        })
      : [],
  ]);

  const nameById = new Map<number, string>();
  for (const row of names) {
    if (!nameById.has(row.product_id) || row.language_id === languageId) nameById.set(row.product_id, row.name);
  }
  const storeById = new Map<number, string>();
  for (const row of stores) {
    if (!storeById.has(row.customer_id) || row.language_id === languageId) storeById.set(row.customer_id, row.name);
  }
  const productById = new Map(products.map((row) => [row.product_id, row]));

  return links
    .map((link) => {
      const product = productById.get(link.product_id);
      if (!product) return null;
      return {
        id: link.product_id,
        productId: link.product_id,
        image: product.image,
        name: nameById.get(link.product_id) ?? "",
        seller: storeById.get(link.seller_id) ?? "",
        model: product.model,
        price: Number(product.price),
        quantity: product.quantity,
        status: product.status,
        approved: link.is_approved,
      };
    })
    .filter((row): row is SellerProductRow => row !== null);
}

export async function sellerEnquiryRows(): Promise<SellerEnquiryRow[]> {
  const rows = await db.purpletreeVendorEnquiries.findMany({
    select: { id: true, seller_id: true, message: true, created_at: true, seen: true },
    orderBy: { id: "desc" },
    take: 200,
  });
  const sellerIds = [...new Set(rows.map((row) => row.seller_id))];
  const [sellers, stores] = await Promise.all([
    sellerIds.length
      ? db.customer.findMany({
          where: { customer_id: { in: sellerIds } },
          select: { customer_id: true, firstname: true, lastname: true, email: true },
        })
      : [],
    // The old list's المتجر column is oc_purpletree_vendor_stores.store_name; the ka_vendor
    // description is a different add-on's name and is empty for most stores, which is why the
    // column showed «—».
    sellerIds.length
      ? db.purpletreeVendorStores.findMany({
          where: { seller_id: { in: sellerIds } },
          select: { seller_id: true, store_name: true },
        })
      : [],
  ]);
  const sellerById = new Map(sellers.map((row) => [row.customer_id, row]));
  const storeById = new Map(stores.map((row) => [row.seller_id, row.store_name]));

  return rows.map((row) => {
    const seller = sellerById.get(row.seller_id);
    return {
      id: row.id,
      seller: seller ? `${seller.firstname} ${seller.lastname}`.trim() : "",
      store: storeById.get(row.seller_id) ?? "",
      email: seller?.email ?? "",
      message: row.message,
      dateAdded: row.created_at.toISOString(),
      seen: row.seen !== 0,
    };
  });
}

/** A seller's share of an order, as the old «طلبات المبيعات» lists it. */
export type SellerOrderRow = {
  id: number;
  orderId: number;
  customer: string;
  store: string;
  orderStatus: string;
  adminStatus: string;
  commission: number;
  shipping: number;
  products: string;
  total: number;
  dateAdded: string;
  dateModified: string;
};

export async function sellerOrderRows(): Promise<SellerOrderRow[]> {
  const languageId = await defaultLanguage();
  const rows = await db.purpletreeVendorOrders.findMany({
    select: {
      id: true,
      order_id: true,
      seller_id: true,
      total_price: true,
      shipping: true,
      order_status_id: true,
      seen: true,
      created_at: true,
      updated_at: true,
    },
    orderBy: { id: "desc" },
    take: 200,
  });

  const vendorOrderIds = rows.map((row) => row.id);
  const commissionRows = vendorOrderIds.length
    ? await db.purpletreeVendorCommissions.findMany({
        where: { vendor_order_table_id: { in: vendorOrderIds } },
        select: { vendor_order_table_id: true, commission: true },
      })
    : [];
  const commissionByVendorOrder = new Map<number, number>();
  for (const row of commissionRows) {
    commissionByVendorOrder.set(
      row.vendor_order_table_id,
      (commissionByVendorOrder.get(row.vendor_order_table_id) ?? 0) + Number(row.commission),
    );
  }
  const orderIds = [...new Set(rows.map((row) => row.order_id))];
  const sellerIds = [...new Set(rows.map((row) => row.seller_id))];
  const [orders, stores, statuses, productRows] = await Promise.all([
    orderIds.length
      ? db.order.findMany({
          where: { order_id: { in: orderIds } },
          select: { order_id: true, firstname: true, lastname: true, customer_id: true },
        })
      : [],
    sellerIds.length
      ? db.kaVendorDescription.findMany({
          where: { customer_id: { in: sellerIds } },
          select: { customer_id: true, name: true, language_id: true },
        })
      : [],
    db.orderStatus.findMany({ where: { language_id: languageId }, select: { order_status_id: true, name: true } }),
    orderIds.length
      ? db.orderProduct.findMany({
          where: { order_id: { in: orderIds } },
          select: { order_id: true, name: true },
          orderBy: { order_product_id: "asc" },
        })
      : [],
  ]);
  const productsByOrder = new Map<number, string[]>();
  for (const row of productRows) {
    const list = productsByOrder.get(row.order_id) ?? [];
    list.push(row.name);
    productsByOrder.set(row.order_id, list);
  }

  const orderById = new Map(orders.map((row) => [row.order_id, row]));
  const storeById = new Map<number, string>();
  for (const row of stores) {
    if (!storeById.has(row.customer_id) || row.language_id === languageId) storeById.set(row.customer_id, row.name);
  }
  const statusById = new Map(statuses.map((row) => [row.order_status_id, row.name]));

  return rows.map((row) => {
    const order = orderById.get(row.order_id);
    return {
      id: row.id,
      orderId: row.order_id,
      customer: order ? `${order.firstname} ${order.lastname}`.trim() : "",
      store: storeById.get(row.seller_id) ?? "",
      orderStatus: statusById.get(row.order_status_id) ?? "",
      adminStatus: row.seen !== 0 ? "مقروء" : "جديد",
      commission: commissionByVendorOrder.get(row.id) ?? 0,
      shipping: Number(row.shipping),
      products: (productsByOrder.get(row.order_id) ?? []).join("، "),
      total: Number(row.total_price),
      dateAdded: row.created_at.toISOString(),
      dateModified: row.updated_at.toISOString(),
    };
  });
}

/** A customer's review of a seller's store. */
export type SellerReviewRow = {
  id: number;
  customer: string;
  store: string;
  title: string;
  rating: number;
  status: boolean;
  dateAdded: string;
};

export async function sellerReviewRows(): Promise<SellerReviewRow[]> {
  const rows = await db.purpletreeVendorReviews.findMany({
    select: { id: true, seller_id: true, customer_id: true, review_title: true, rating: true, status: true, created_at: true },
    orderBy: { id: "desc" },
    take: 200,
  });
  const ids = [...new Set([...rows.map((row) => row.seller_id), ...rows.map((row) => row.customer_id)])];
  const [people, stores] = await Promise.all([
    ids.length
      ? db.customer.findMany({
          where: { customer_id: { in: ids } },
          select: { customer_id: true, firstname: true, lastname: true },
        })
      : [],
    ids.length
      ? db.kaVendorDescription.findMany({ where: { customer_id: { in: ids } }, select: { customer_id: true, name: true } })
      : [],
  ]);
  const nameById = new Map(people.map((row) => [row.customer_id, `${row.firstname} ${row.lastname}`.trim()]));
  const storeById = new Map(stores.map((row) => [row.customer_id, row.name]));

  return rows.map((row) => ({
    id: row.id,
    customer: nameById.get(row.customer_id) ?? "",
    store: storeById.get(row.seller_id) ?? "",
    title: row.review_title,
    rating: row.rating,
    status: row.status,
    dateAdded: row.created_at.toISOString(),
  }));
}

/** A seller's plan subscription state. */
export type SellerSubscriptionRow = {
  id: number;
  seller: string;
  state: string;
  activePlans: number;
};

export async function sellerSubscriptionRows(): Promise<SellerSubscriptionRow[]> {
  const rows = await db.purpletreeVendorPlanSubscription.findMany({
    select: { id: true, seller_id: true, status_id: true },
    orderBy: { id: "desc" },
    take: 200,
  });
  const sellerIds = [...new Set(rows.map((row) => row.seller_id))];
  const [people, statuses, plans] = await Promise.all([
    sellerIds.length
      ? db.customer.findMany({
          where: { customer_id: { in: sellerIds } },
          select: { customer_id: true, firstname: true, lastname: true },
        })
      : [],
    db.purpletreeVendorPlanInvoiceStatusL.findMany({ select: { status_id: true, status: true } }),
    sellerIds.length
      ? db.purpletreeVendorSellerPlan.groupBy({ by: ["seller_id"], _count: { id: true } })
      : [],
  ]);
  const nameById = new Map(people.map((row) => [row.customer_id, `${row.firstname} ${row.lastname}`.trim()]));
  const statusById = new Map(statuses.map((row) => [row.status_id, row.status]));
  const plansBySeller = new Map(plans.map((row) => [row.seller_id, row._count.id]));

  return rows.map((row) => ({
    id: row.id,
    seller: nameById.get(row.seller_id) ?? "",
    state: statusById.get(row.status_id) ?? "",
    activePlans: plansBySeller.get(row.seller_id) ?? 0,
  }));
}
